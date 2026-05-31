document.addEventListener('DOMContentLoaded', async () => {
  // --- Check Auth ---
  try {
    await apiFetch('/api/auth/me');
  } catch (e) {
    // Redirect handled by apiFetch
    return;
  }

  // --- Navigation ---
  const navItems = document.querySelectorAll('.sidebar li[data-target]');
  const sections = document.querySelectorAll('.section');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(nav => nav.classList.remove('active'));
      sections.forEach(sec => sec.classList.remove('active'));
      
      item.classList.add('active');
      const target = document.getElementById(item.getAttribute('data-target'));
      if (target) {
        target.classList.add('active');
        if (target.id === 'exams-section') loadExams();
        if (target.id === 'classrooms-section') loadClassrooms();
        if (target.id === 'generate-section') loadGenerateOptions();
        if (target.id === 'view-section') loadViewOptions();
      }
    });
  });

  // --- Logout ---
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/index.html';
    } catch (e) {
      showToast('Logout failed', 'error');
    }
  });

  // --- File Upload (Students) ---
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const fileList = document.getElementById('fileList');
  const uploadBtn = document.getElementById('uploadBtn');
  let selectedFiles = [];

  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.borderColor = 'var(--accent-teal)'; });
  dropZone.addEventListener('dragleave', () => { dropZone.style.borderColor = 'var(--border-color)'; });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.style.borderColor = 'var(--border-color)';
    handleFiles(e.dataTransfer.files);
  });
  fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

  function handleFiles(files) {
    selectedFiles = Array.from(files);
    fileList.innerHTML = selectedFiles.map(f => `<div>${f.name}</div>`).join('');
    uploadBtn.style.display = selectedFiles.length ? 'block' : 'none';
  }

  uploadBtn.addEventListener('click', async () => {
    const formData = new FormData();
    selectedFiles.forEach(file => formData.append('files', file));
    
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading...';
    
    try {
      const res = await apiFetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      showToast(`${res.message}. Inserted/Updated: ${res.insertedCount}`);
      selectedFiles = [];
      fileList.innerHTML = '';
      uploadBtn.style.display = 'none';
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.textContent = 'Upload Files';
    }
  });

  // --- Exams (Manual & Excel) ---
  const examForm = document.getElementById('examForm');
  examForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      subject: document.getElementById('examSubject').value,
      semester: parseInt(document.getElementById('examSemester').value, 10),
      branch: document.getElementById('examBranch').value,
      exam_date: document.getElementById('examDate').value,
      exam_time: document.getElementById('examTime').value,
    };
    try {
      await apiFetch('/api/exams', { method: 'POST', body: data });
      showToast('Exam created');
      examForm.reset();
      loadExams();
    } catch (e) { showToast(e.message, 'error'); }
  });
  
  // Exam Excel Upload
  const examDropZone = document.getElementById('examDropZone');
  const examFileInput = document.getElementById('examFileInput');
  const examFileName = document.getElementById('examFileName');
  const uploadExamBtn = document.getElementById('uploadExamBtn');
  let selectedExamFile = null;

  examDropZone.addEventListener('click', () => examFileInput.click());
  examDropZone.addEventListener('dragover', (e) => { e.preventDefault(); examDropZone.style.borderColor = 'var(--accent-teal)'; });
  examDropZone.addEventListener('dragleave', () => { examDropZone.style.borderColor = 'var(--border-color)'; });
  examDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    examDropZone.style.borderColor = 'var(--border-color)';
    if (e.dataTransfer.files.length > 0) {
      handleExamFile(e.dataTransfer.files[0]);
    }
  });
  examFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleExamFile(e.target.files[0]);
  });

  function handleExamFile(file) {
    selectedExamFile = file;
    examFileName.textContent = file.name;
    uploadExamBtn.style.display = 'block';
  }

  uploadExamBtn.addEventListener('click', async () => {
    if (!selectedExamFile) return;
    
    const formData = new FormData();
    formData.append('file', selectedExamFile);
    
    uploadExamBtn.disabled = true;
    uploadExamBtn.textContent = 'Uploading...';
    
    try {
      const res = await apiFetch('/api/exams/upload', {
        method: 'POST',
        body: formData
      });
      showToast(res.message);
      selectedExamFile = null;
      examFileName.textContent = '';
      uploadExamBtn.style.display = 'none';
      loadExams();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      uploadExamBtn.disabled = false;
      uploadExamBtn.textContent = 'Upload Exams';
      examFileInput.value = '';
    }
  });

  async function loadExams() {
    try {
      const exams = await apiFetch('/api/exams');
      const tbody = document.querySelector('#examsTable tbody');
      tbody.innerHTML = exams.map(ex => `
        <tr>
          <td>${ex.subject}</td>
          <td>${ex.semester}</td>
          <td>${ex.branch}</td>
          <td>${formatDate(ex.exam_date)} ${formatTime(ex.exam_time)}</td>
          <td><button class="danger" style="padding: 5px 10px;" onclick="deleteExam(${ex.exam_id})">Del</button></td>
        </tr>
      `).join('');
    } catch (e) { showToast('Failed to load exams', 'error'); }
  }

  window.deleteExam = async (id) => {
    if(!confirm('Are you sure? This deletes allocations too.')) return;
    try {
      await apiFetch(`/api/exams/${id}`, { method: 'DELETE' });
      showToast('Exam deleted');
      loadExams();
    } catch(e) { showToast(e.message, 'error'); }
  };

  const deleteAllExamsBtn = document.getElementById('deleteAllExamsBtn');
  if (deleteAllExamsBtn) {
    deleteAllExamsBtn.addEventListener('click', async () => {
      if(!confirm('Are you absolutely sure you want to delete ALL exams? This will also delete all generated seating allocations. This action cannot be undone.')) return;
      try {
        await apiFetch('/api/exams/all', { method: 'DELETE' });
        showToast('All exams deleted successfully');
        loadExams();
      } catch(e) {
        showToast(e.message, 'error');
      }
    });
  }

  // --- Classrooms ---
  const classroomForm = document.getElementById('classroomForm');
  classroomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      room_number: document.getElementById('roomNumber').value,
      rows_count: parseInt(document.getElementById('rowsCount').value, 10),
      columns_count: parseInt(document.getElementById('columnsCount').value, 10),
      seats_per_bench: parseInt(document.getElementById('seatsPerBench').value, 10),
    };
    try {
      await apiFetch('/api/classrooms', { method: 'POST', body: data });
      showToast('Classroom added');
      classroomForm.reset();
      loadClassrooms();
    } catch (e) { showToast(e.message, 'error'); }
  });

  async function loadClassrooms() {
    try {
      const rooms = await apiFetch('/api/classrooms');
      const tbody = document.querySelector('#classroomsTable tbody');
      tbody.innerHTML = rooms.map(r => `
        <tr>
          <td>${r.room_number}</td>
          <td>${r.rows_count} x ${r.columns_count}</td>
          <td>${r.seats_per_bench}</td>
          <td>${r.rows_count * r.columns_count * r.seats_per_bench}</td>
          <td><button class="danger" style="padding: 5px 10px;" onclick="deleteClassroom(${r.room_id})">Del</button></td>
        </tr>
      `).join('');
    } catch (e) { showToast('Failed to load classrooms', 'error'); }
  }

  window.deleteClassroom = async (id) => {
    if(!confirm('Are you sure?')) return;
    try {
      await apiFetch(`/api/classrooms/${id}`, { method: 'DELETE' });
      showToast('Classroom deleted');
      loadClassrooms();
    } catch(e) { showToast(e.message, 'error'); }
  };

  // --- Generate Seating ---
  async function loadGenerateOptions() {
    try {
      const [exams, rooms] = await Promise.all([
        apiFetch('/api/exams'),
        apiFetch('/api/classrooms')
      ]);

      const eDiv = document.getElementById('examCheckboxes');
      
      // Group exams by Year
      const years = { 1: [], 2: [], 3: [], 4: [] };
      exams.forEach(e => {
        const year = Math.ceil(e.semester / 2);
        if (years[year]) years[year].push(e);
      });

      let examsHtml = '';
      for (let y = 1; y <= 4; y++) {
        if (years[y].length > 0) {
          examsHtml += `
            <div style="margin-bottom: 15px; padding: 15px; background: rgba(0,0,0,0.3); border-radius: 8px;">
              <h4 style="margin-bottom: 10px; color: var(--accent-teal); border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;">
                Year ${y} (Semester ${y*2-1} & ${y*2})
              </h4>
          `;
          years[y].forEach(e => {
            examsHtml += `
              <label style="display: flex; align-items: center; gap: 12px; margin: 10px 0; cursor: pointer;">
                <input type="checkbox" name="selExam" value="${e.exam_id}" style="margin: 0; width: 16px; height: 16px;">
                <span style="flex: 1; font-weight: 500;">${e.subject} (${e.branch})</span>
                <span style="font-size: 0.85em; color: var(--text-secondary); background: rgba(255,255,255,0.1); padding: 2px 8px; border-radius: 4px;">
                  ${formatDate(e.exam_date)}
                </span>
              </label>
            `;
          });
          examsHtml += `</div>`;
        }
      }
      eDiv.innerHTML = examsHtml || '<p style="color: var(--text-secondary);">No exams available.</p>';

      const rDiv = document.getElementById('classroomCheckboxes');
      rDiv.innerHTML = rooms.map(r => `
        <label style="display: flex; align-items: center; gap: 12px; margin: 10px 0; cursor: pointer; padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px;">
          <input type="checkbox" name="selRoom" value="${r.room_id}" style="margin: 0; width: 16px; height: 16px;">
          <span style="font-weight: 500;">Room ${r.room_number}</span>
          <span style="font-size: 0.85em; color: var(--text-secondary); background: rgba(255,255,255,0.1); padding: 2px 8px; border-radius: 4px;">
            Capacity: ${r.rows_count * r.columns_count * r.seats_per_bench}
          </span>
        </label>
      `).join('');
    } catch (e) { showToast('Failed to load options', 'error'); }
  }

  document.getElementById('generateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const examIds = Array.from(document.querySelectorAll('input[name="selExam"]:checked')).map(cb => Number(cb.value));
    const classroomIds = Array.from(document.querySelectorAll('input[name="selRoom"]:checked')).map(cb => Number(cb.value));
    
    if (examIds.length === 0 || classroomIds.length === 0) {
      return showToast('Select at least one exam and one classroom', 'error');
    }

    const btn = document.getElementById('generateBtn');
    btn.disabled = true;
    btn.textContent = 'Generating...';

    try {
      await apiFetch('/api/seating/generate', {
        method: 'POST',
        body: { examIds, classroomIds }
      });
      showToast('Seating generated successfully!');
      // document.querySelector('li[data-target="view-section"]').click();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate Seating';
    }
  });

  // --- View & Export ---
  let currentSeatingData = null;

  async function loadViewOptions() {
    try {
      const sessions = await apiFetch('/api/seating/sessions');
      const select = document.getElementById('viewExamSelect');
      select.innerHTML = '<option value="">Select a Session to view layout</option>' + 
        sessions.map(s => `<option value="${s.exam_date}|${s.exam_time}">${formatDate(s.exam_date)} - ${formatTime(s.exam_time)}</option>`).join('');
    } catch (e) { console.error(e); }
  }

  document.getElementById('viewExamSelect').addEventListener('change', async (e) => {
    const val = e.target.value;
    if (!val) {
      document.getElementById('seatingDisplay').innerHTML = '';
      currentSeatingData = null;
      return;
    }
    
    const [date, time] = val.split('|');
    
    try {
      const data = await apiFetch(`/api/seating/session/${date}/${time}`);
      currentSeatingData = data;
      renderTable(data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('viewTableBtn').addEventListener('click', () => {
    if (currentSeatingData) renderTable(currentSeatingData);
  });

  document.getElementById('exportExcelBtn').addEventListener('click', () => {
    const val = document.getElementById('viewExamSelect').value;
    if (!val) return showToast('Select a session first', 'error');
    const [date, time] = val.split('|');
    window.location.href = `/api/seating/export/${date}/${time}`;
  });

  function renderTable(data) {
    const container = document.getElementById('seatingDisplay');
    if (data.length === 0) return container.innerHTML = '<p>No seating found.</p>';

    let html = '';
    
    data.forEach(room => {
      html += `
        <div style="margin-bottom: 30px; background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px;">
          <h3 style="color: var(--accent-teal); margin-bottom: 15px;">Room: ${room.room_number}</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: rgba(0,0,0,0.3);">
                <th style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">Bench</th>
                <th style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">Left</th>
                <th style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${room.seats_per_bench === 3 ? 'Center' : 'Right'}</th>
                ${room.seats_per_bench === 3 ? '<th style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">Right</th>' : ''}
              </tr>
            </thead>
            <tbody>
      `;

      // Iterate over all possible benches in the room to show empty seats properly
      for (let benchNum = 1; benchNum <= room.total_benches; benchNum++) {
        const b = room.benches[benchNum] || {};
        const left = b['LEFT'] ? `${b['LEFT'].usn}<br><span style="font-size: 0.8em; color: var(--text-secondary);">${b['LEFT'].subject}</span>` : '-';
        const right = b['RIGHT'] ? `${b['RIGHT'].usn}<br><span style="font-size: 0.8em; color: var(--text-secondary);">${b['RIGHT'].subject}</span>` : '-';
        
        if (room.seats_per_bench === 3) {
          const middle = b['MIDDLE'] ? `${b['MIDDLE'].usn}<br><span style="font-size: 0.8em; color: var(--text-secondary);">${b['MIDDLE'].subject}</span>` : '-';
          html += `
            <tr>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center; font-weight: bold;">${benchNum}</td>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${left}</td>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${middle}</td>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${right}</td>
            </tr>
          `;
        } else {
          html += `
            <tr>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center; font-weight: bold;">${benchNum}</td>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${left}</td>
              <td style="padding: 10px; border: 1px solid var(--border-color); text-align: center;">${right}</td>
            </tr>
          `;
        }
      }
      
      html += `
            </tbody>
          </table>
        </div>
      `;
    });
    
    container.innerHTML = html;
  }

});

document.addEventListener('DOMContentLoaded', () => {
  const searchForm = document.getElementById('searchForm');
  const resultContainer = document.getElementById('resultContainer');
  const resName = document.getElementById('resName');
  const resDetails = document.getElementById('resDetails');
  const examsList = document.getElementById('examsList');

  if (searchForm) {
    searchForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const usn = document.getElementById('usn').value.trim();
      if (!usn) return;
      
      const btn = searchForm.querySelector('button');
      btn.disabled = true;
      btn.textContent = 'Searching...';
      resultContainer.style.display = 'none';
      
      try {
        const response = await apiFetch(`/api/students/search?usn=${encodeURIComponent(usn)}`);
        const data = response.data;
        
        if (data && data.length > 0) {
          const student = data[0];
          resName.textContent = student.name;
          resDetails.textContent = `USN: ${student.usn} | Sem: ${student.semester} | Branch: ${student.branch} | Sec: ${student.section}`;
          
          examsList.innerHTML = '';
          
          data.forEach(exam => {
            if (exam.subject) {
              const div = document.createElement('div');
              div.style.background = 'rgba(255,255,255,0.05)';
              div.style.padding = '15px';
              div.style.borderRadius = '8px';
              div.style.marginBottom = '10px';
              
              const status = exam.room_number ? 
                `<span style="color: var(--accent-teal);">Room: ${exam.room_number} | Bench: ${exam.bench_number} | Seat: ${exam.seat_position}</span>` :
                `<span style="color: var(--text-secondary);">Seating not generated yet</span>`;
                
              div.innerHTML = `
                <h4 style="margin-bottom: 5px;">${exam.subject}</h4>
                <p style="font-size: 0.85em; color: var(--text-secondary); margin-bottom: 10px;">
                  Date: ${formatDate(exam.exam_date)} | Time: ${formatTime(exam.exam_time)}
                </p>
                <div style="font-weight: 600; padding: 10px; background: rgba(0,0,0,0.3); border-radius: 6px; display: inline-block;">
                  ${status}
                </div>
              `;
              examsList.appendChild(div);
            }
          });
          
          if (examsList.children.length === 0) {
            examsList.innerHTML = '<p style="color: var(--text-secondary);">No exams scheduled yet.</p>';
          }
          
          resultContainer.style.display = 'block';
        }
      } catch (error) {
        showToast(error.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Search';
      }
    });
  }
});

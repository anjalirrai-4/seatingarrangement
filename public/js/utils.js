// Utility Functions

const showToast = (message, type = 'success') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.borderLeft = `4px solid ${type === 'success' ? 'var(--accent-teal)' : 'var(--accent-red)'}`;
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

const apiFetch = async (url, options = {}) => {
  options.credentials = 'same-origin'; // To send cookies/session
  if (options.body && !(options.body instanceof FormData)) {
    options.headers = {
      ...options.headers,
      'Content-Type': 'application/json'
    };
    options.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, options);
  
  if (response.status === 401 && window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
    window.location.href = '/index.html';
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'API request failed');
  }

  return data;
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString();
};

const formatTime = (timeString) => {
  if (!timeString) return '';
  return timeString.substring(0, 5); // Assuming HH:mm:ss
};

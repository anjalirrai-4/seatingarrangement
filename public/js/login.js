document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const btn = loginForm.querySelector('button');
      
      btn.disabled = true;
      btn.textContent = 'Logging in...';
      
      try {
        await apiFetch('/api/auth/login', {
          method: 'POST',
          body: { email, password }
        });
        
        window.location.href = '/dashboard.html';
      } catch (error) {
        showToast(error.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Log In';
      }
    });
  }
});

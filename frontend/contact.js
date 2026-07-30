document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('contact-status');
  if (!form || !status) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
      name: document.getElementById('contact-name')?.value?.trim(),
      email: document.getElementById('contact-email')?.value?.trim(),
      subject: document.getElementById('contact-subject')?.value?.trim(),
      message: document.getElementById('contact-message')?.value?.trim()
    };

    if (!payload.name || !payload.email || !payload.message) {
      status.textContent = 'Please fill name, email, and message.';
      return;
    }

    status.textContent = 'Sending...';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Unable to send message');
      }

      form.reset();
      status.textContent = 'Message sent successfully.';
    } catch (_error) {
      status.textContent = 'Could not send message right now. Please try again.';
    }
  });
});

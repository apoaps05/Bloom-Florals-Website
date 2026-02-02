// ===============================
// Mobile Navbar Toggle
// ===============================
const menu = document.querySelector('#mobile-menu');
const menuLinks = document.querySelector('.navbar__menu');

const mobileMenu = () => {
  menu.classList.toggle('is-active');
  menuLinks.classList.toggle('active');
};

if (menu && menuLinks) {
  menu.addEventListener('click', mobileMenu);
}

// ===============================
// Prevent Flash of Unstyled Content
// ===============================
window.addEventListener('load', () => {
  document.body.classList.add('loaded');
});

// ===============================
// Scroll Fade-Up Animation
// ===============================
const observer = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('show');
        observer.unobserve(entry.target); // animate once
      }
    });
  },
  { threshold: 0.2 }
);

document.querySelectorAll('.fade-up').forEach(el => {
  observer.observe(el);
});

// ===============================
// Smooth Scroll for Anchor Links
// ===============================
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    e.preventDefault();
    const target = document.querySelector(this.getAttribute('href'));

    if (target) {
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  });
});

// ===============================
// PROFILE TOGGLE
// ===============================
const profileToggle = document.getElementById('profile-toggle');

if (profileToggle) {
  profileToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    profileToggle.classList.toggle('active');
  });

  document.addEventListener('click', () => {
    profileToggle.classList.remove('active');
  });
}


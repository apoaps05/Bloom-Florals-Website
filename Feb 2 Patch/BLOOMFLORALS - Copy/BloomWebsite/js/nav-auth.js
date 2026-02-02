import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import { getAuth, signOut } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b",
  measurementId: "G-7589NPXMWL"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const signOutLinks = document.querySelectorAll('.profile-menu .danger');

signOutLinks.forEach((link) => {
  link.addEventListener('click', async (event) => {
    event.preventDefault();
    try {
      await signOut(auth);
      localStorage.removeItem('loggedInUserId');
      window.location.href = 'Login_Register.html';
    } catch (error) {
      console.error('Sign out failed:', error);
      alert('Unable to sign out. Please try again.');
    }
  });
});

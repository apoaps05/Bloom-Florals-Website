 // Import the functions you need from the SDKs you need
 import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";
import{getFirestore, setDoc, doc, getDoc} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js"
 
 const firebaseConfig = {
apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b",
  measurementId: "G-7589NPXMWL"
 };

 // Initialize Firebase
 const app = initializeApp(firebaseConfig);
 const db = getFirestore(app);

 function showMessage(message, divId){
    var messageDiv=document.getElementById(divId);
    messageDiv.style.display="block";
    messageDiv.innerHTML=message;
    messageDiv.style.opacity=1;
    setTimeout(function(){
        messageDiv.style.opacity=0;
    },5000);
 }
 const signUp=document.getElementById('submitSignUp');
 signUp.addEventListener('click', (event)=>{
    event.preventDefault();
    const email=document.getElementById('rEmail').value;
    const password=document.getElementById('rPassword').value;
    const confirmPassword=document.getElementById('rPasswordConfirm').value;
    const firstName=document.getElementById('fName').value;
    const lastName=document.getElementById('lName').value;

    if(password !== confirmPassword){
        showMessage('Passwords do not match', 'signUpMessage');
        return;
    }

    const auth=getAuth();

    createUserWithEmailAndPassword(auth, email, password)
    .then((userCredential)=>{
        const user=userCredential.user;
        const userData={
            email: email,
            firstName: firstName,
            lastName:lastName,
            displayName: `${firstName} ${lastName}`.trim()
        };
        showMessage('Account Created Successfully', 'signUpMessage');
        const docRef=doc(db, "users", user.uid);
        setDoc(docRef,userData)
        .then(()=>{
            window.location.href='Login_Register.html';
        })
        .catch((error)=>{
            console.error("error writing document", error);
            showMessage('Account created, but profile save failed. Please try logging in again.', 'signUpMessage');

        });
    })
    .catch((error)=>{
        const errorCode=error.code;
        if(errorCode=='auth/email-already-in-use'){
            showMessage('Email Address Already Exists !!!', 'signUpMessage');
        }
        else{
            showMessage('unable to create User', 'signUpMessage');
        }
    })
 });

 const signIn=document.getElementById('submitSignIn');
 signIn.addEventListener('click', (event)=>{
    event.preventDefault();
    const email=document.getElementById('email').value;
    const password=document.getElementById('password').value;
    const auth=getAuth();

    signInWithEmailAndPassword(auth, email,password)
    .then((userCredential)=>{
        showMessage('login is successful', 'signInMessage');
        const user=userCredential.user;
        localStorage.setItem('loggedInUserId', user.uid);
        const adminRef = doc(db, "admins", user.uid);
        getDoc(adminRef)
        .then((adminSnap) => {
            if (adminSnap.exists()) {
                window.location.href='dashboard.html';
                return;
            }
            window.location.href='homepage.html';
        })
        .catch((error) => {
            console.error("error checking admin", error);
            window.location.href='homepage.html';
        });
    })
    .catch((error)=>{
        const errorCode = error.code || "unknown";
        console.error("signIn error:", errorCode, error.message);
        if(errorCode==='auth/invalid-credential'){
            showMessage('Incorrect Email or Password', 'signInMessage');
        }
        else if (errorCode === 'auth/user-not-found') {
            showMessage('Account does not exist', 'signInMessage');
        }
        else{
            showMessage(`Sign-in failed (${errorCode}). Check console.`, 'signInMessage');
        }
    })
 })

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js";
import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Shared formatting and date helpers.
class AppUtils {
  static parseSeminarDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value.toDate === "function") return value.toDate();
    if (typeof value === "object" && typeof value.seconds === "number") {
      return new Date(value.seconds * 1000);
    }
    if (typeof value === "string") {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split("-").map(Number);
        return new Date(year, month - 1, day);
      }
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  }

  static formatSeminarDate(value) {
    const date = AppUtils.parseSeminarDate(value);
    if (!date) return typeof value === "string" ? value : "-";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  static isUpcoming(dateValue) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const seminarDate = AppUtils.parseSeminarDate(dateValue);
    if (!seminarDate) return true;

    const normalized = new Date(seminarDate);
    normalized.setHours(0, 0, 0, 0);
    return normalized >= today;
  }
}

// Tiny DOM helpers to keep selectors consistent.
class Dom {
  static qs(selector, root = document) {
    return root.querySelector(selector);
  }

  static setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value || "-";
  }
}

// Renders seminar list and fills booking details on the booking page.
class SeminarCatalog {
  constructor() {
    this.seminarMap = new Map();
    this.seminars = [];
    this.currentSeminar = null;
  }

  setSeminars(seminars) {
    this.seminarMap.clear();
    this.seminars = seminars.map((seminar) => {
      this.seminarMap.set(seminar.id, seminar);
      return seminar;
    });
  }

  renderList() {
    const list = document.getElementById("seminarList");
    if (!list) return;

    list.innerHTML = "";
    let upcomingCount = 0;

    this.seminars.forEach((seminar) => {
      if (!AppUtils.isUpcoming(seminar.date)) return;

      const item = document.createElement("a");
      item.className = "seminar-option";
      item.href = `seminar-booking.html?id=${encodeURIComponent(seminar.id)}`;
      const dateLabel = AppUtils.formatSeminarDate(seminar.date);
      item.setAttribute("aria-label", `${seminar.title} on ${dateLabel}`);

      const title = document.createElement("span");
      title.className = "option-title";
      title.textContent = seminar.title;

      const meta = document.createElement("span");
      meta.className = "option-meta";
      meta.textContent = `${dateLabel} - ${seminar.time || "Time TBA"}`;

      item.append(title, meta);
      list.appendChild(item);
      upcomingCount += 1;
    });

    const noUpcoming = document.getElementById("noUpcoming");
    if (noUpcoming) {
      noUpcoming.hidden = upcomingCount !== 0;
    }
  }

  fillBookingDetails() {
    const titleEl = document.getElementById("seminarTitle");
    if (!titleEl) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const seminar = this.seminarMap.get(id);

    const invalidCard = document.getElementById("invalidSeminar");
    const submitBtn = document.getElementById("submitSeminar");

    if (!seminar || !AppUtils.isUpcoming(seminar.date)) {
      if (invalidCard) {
        invalidCard.hidden = false;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add("disabled");
      }
      return;
    }

    this.currentSeminar = seminar;

    const selectedTag = document.getElementById("selectedTag");
    const dateEl = document.getElementById("seminarDate");
    const timeEl = document.getElementById("seminarTime");
    const locationEl = document.getElementById("seminarLocation");
    const vibeEl = document.getElementById("seminarVibe");
    const descEl = document.getElementById("seminarDesc");
    const imageEl = document.getElementById("seminarImage");

    const dateLabel = AppUtils.formatSeminarDate(seminar.date);

    if (selectedTag) {
      selectedTag.textContent = `${seminar.title} - ${dateLabel}`;
    }
    titleEl.textContent = seminar.title;
    if (dateEl) dateEl.textContent = dateLabel;
    if (timeEl) timeEl.textContent = seminar.time || "Time TBA";
    if (locationEl) locationEl.textContent = seminar.location || "Location TBA";
    if (vibeEl) vibeEl.textContent = seminar.vibe || "-";
    if (descEl) descEl.textContent = seminar.description || "-";
    if (imageEl) {
      imageEl.src = seminar.image || "images/event1.jpg";
      imageEl.alt = `${seminar.title} cover`;
    }
  }

  getCurrentSeminar() {
    return this.currentSeminar;
  }
}

// Handles booking submission logic for the seminar booking page.
class BookingHandler {
  constructor({ db, getCurrentSeminar, getCurrentUser, getUserProfile }) {
    this.db = db;
    this.getCurrentSeminar = getCurrentSeminar;
    this.getCurrentUser = getCurrentUser;
    this.getUserProfile = getUserProfile;
  }

  init() {
    const submitBtn = document.getElementById("submitSeminar");
    if (!submitBtn) return;

    submitBtn.addEventListener("click", () => this.handleSubmit());
  }

  async handleSubmit() {
    const proof = document.getElementById("paymentProof")?.files?.[0];
    const currentSeminar = this.getCurrentSeminar();
    const currentUser = this.getCurrentUser();
    const currentUserProfile = this.getUserProfile();

    if (!currentSeminar) {
      alert("Please choose a seminar from the upcoming list first.");
      return;
    }

    if (!proof) {
      alert("Please upload your GCash proof of payment.");
      return;
    }

    if (!currentUser) {
      alert("Please log in again.");
      window.location.href = "Login_Register.html";
      return;
    }

    const bookingData = {
      userId: currentUser.uid,
      userEmail: currentUser.email,
      userName: currentUserProfile?.name || "",
      bookingType: "seminar",
      seminarId: currentSeminar.id,
      seminarTitle: currentSeminar.title,
      seminarDate: AppUtils.formatSeminarDate(currentSeminar.date),
      seminarTime: currentSeminar.time || "",
      seminarLocation: currentSeminar.location || "",
      slotCount: 1,
      paymentMethod: "GCash",
      paymentStatus: "pending_verification",
      paymentProofName: proof.name,
      status: "pending",
      timestamp: serverTimestamp()
    };

    try {
      await addDoc(collection(this.db, "bookings"), bookingData);
      alert("Your slot has been reserved and is pending verification.");
      window.location.href = "seminar.html";
    } catch (error) {
      console.error("Error saving seminar booking:", error);
      alert("Failed to reserve slot. Please try again.");
    }
  }
}

// Fetches and renders basic user profile info.
class UserProfile {
  constructor({ db }) {
    this.db = db;
    this.profile = null;
  }

  getProfile() {
    return this.profile;
  }

  async fill(user) {
    const nameSpan = document.getElementById("display-name");
    const emailSpan = document.getElementById("display-email");
    const uidSpan = document.getElementById("display-uid");

    if (!nameSpan && !emailSpan && !uidSpan) return;

    if (emailSpan) emailSpan.textContent = user.email;
    if (uidSpan) uidSpan.textContent = `#${user.uid.substring(0, 6).toUpperCase()}`;

    try {
      const userDocRef = doc(this.db, "users", user.uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists() && nameSpan) {
        const userData = userSnap.data();
        const fullName = `${userData.firstName} ${userData.lastName}`;
        nameSpan.textContent = fullName;
        this.profile = { name: fullName };
      }
    } catch (err) {
      console.error("Error fetching user profile:", err);
      if (nameSpan) nameSpan.textContent = "Error loading name";
    }
  }
}

// App coordinator: auth gating + Firestore listener.
class SeminarApp {
  constructor({ auth, db }) {
    this.auth = auth;
    this.db = db;

    this.currentUser = null;

    this.catalog = new SeminarCatalog();
    this.userProfile = new UserProfile({ db });
    this.bookingHandler = new BookingHandler({
      db,
      getCurrentSeminar: () => this.catalog.getCurrentSeminar(),
      getCurrentUser: () => this.currentUser,
      getUserProfile: () => this.userProfile.getProfile()
    });
  }

  initUI() {
    window.addEventListener("load", () => {
      document.querySelector(".fade-up")?.classList.add("show");
      this.bookingHandler.init();
    });
  }

  startSeminarListener() {
    const seminarListEl = document.getElementById("seminarList");
    const bookingPage = document.getElementById("seminarTitle");

    if (!seminarListEl && !bookingPage) return;

    const seminarsRef = collection(this.db, "seminars");
    const seminarsQuery = query(seminarsRef, orderBy("date", "asc"));

    onSnapshot(seminarsQuery, (snapshot) => {
      const seminarRecords = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return { id: docSnap.id, ...data };
      });

      this.catalog.setSeminars(seminarRecords);
      this.catalog.renderList();
      this.catalog.fillBookingDetails();
    });
  }

  bindAuth() {
    onAuthStateChanged(this.auth, (user) => {
      const needsAuth = document.getElementById("display-email");
      if (!needsAuth) {
        this.startSeminarListener();
        return;
      }

      if (user) {
        this.currentUser = user;
        this.userProfile.fill(user);
        this.startSeminarListener();
      } else {
        window.location.href = "Login_Register.html";
      }
    });
  }
}

const seminarApp = new SeminarApp({ auth, db });
seminarApp.initUI();
seminarApp.bindAuth();

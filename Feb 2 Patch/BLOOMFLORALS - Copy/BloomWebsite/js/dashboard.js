import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b",
  measurementId: "G-7589NPXMWL",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// Shared formatting and business-rule helpers (no DOM state).
class AppUtils {
  static setVisibility(isVisible) {
    document.documentElement.style.visibility = isVisible ? "" : "hidden";
  }

  static redirectTo(path) {
    window.location.href = path;
  }

  static parseDate(value) {
    if (!value) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split("-").map(Number);
      return new Date(year, month - 1, day);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  static formatDate(value) {
    const date = AppUtils.parseDate(value);
    if (!date) return "-";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  static formatCurrency(value) {
    return `PHP ${Number(value || 0).toLocaleString("en-US")}`;
  }

  static getStatusLabel(status) {
    if (!status) return "Pending";
    const normalized = status.replace(/_/g, " ");
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  static getTypeLabel(type) {
    if (type === "event") return "Event";
    if (type === "seminar") return "Seminar";
    return "Popup";
  }

  static normalizeValue(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  static joinParts(parts) {
    return parts.filter(Boolean).join(", ");
  }

  static getLocationSummary(booking) {
    if (booking.seminarLocation) return booking.seminarLocation;
    const locationName = AppUtils.normalizeValue(booking.locationName);
    const city = AppUtils.normalizeValue(booking.locationCity) || AppUtils.normalizeValue(booking.city);
    const province =
      AppUtils.normalizeValue(booking.locationProvince) || AppUtils.normalizeValue(booking.province);
    const tail = city || province;
    if (locationName && tail) return `${locationName} - ${tail}`;
    return locationName || tail || "-";
  }

  static getLocationDetails(booking) {
    if (booking.seminarLocation) {
      return { primary: booking.seminarLocation, secondary: "-" };
    }

    const locationName = AppUtils.normalizeValue(booking.locationName);
    const locationType = AppUtils.normalizeValue(booking.locationType);
    const province =
      AppUtils.normalizeValue(booking.locationProvince) || AppUtils.normalizeValue(booking.province);
    const city = AppUtils.normalizeValue(booking.locationCity) || AppUtils.normalizeValue(booking.city);
    const barangay = AppUtils.normalizeValue(booking.locationBarangay);
    const street = AppUtils.normalizeValue(booking.locationStreet);
    const unit = AppUtils.normalizeValue(booking.locationUnit);
    const landmark = AppUtils.normalizeValue(booking.locationLandmark);
    const postalCode = AppUtils.normalizeValue(booking.locationPostalCode);
    const notes = AppUtils.normalizeValue(booking.locationNotes);

    const primary =
      locationName ||
      (locationType === "venue"
        ? "Event Venue"
        : locationType === "house"
        ? "Private Residence"
        : "-");

    const addressParts = [];
    if (unit) addressParts.push(unit);
    if (street) addressParts.push(street);
    if (barangay) addressParts.push(barangay);
    if (city) addressParts.push(city);
    if (province) addressParts.push(province);
    if (postalCode) addressParts.push(postalCode);

    let secondary = AppUtils.joinParts(addressParts);
    if (landmark) secondary = secondary ? `${secondary} - Landmark: ${landmark}` : `Landmark: ${landmark}`;
    if (notes) secondary = secondary ? `${secondary} - Notes: ${notes}` : `Notes: ${notes}`;

    return { primary: primary || "-", secondary: secondary || "-" };
  }

  static isPendingStatus(status) {
    if (!status) return true;
    return status.toLowerCase().includes("pending");
  }

  static isAcceptedStatus(status) {
    if (!status) return false;
    const normalized = status.toLowerCase();
    return normalized === "accepted" || normalized === "approved";
  }

  static isPastSeminar(seminar) {
    const date = AppUtils.parseDate(seminar.date);
    if (!date) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  }
}

// Small DOM convenience helpers to keep query usage consistent.
class Dom {
  static qs(selector, root = document) {
    return root.querySelector(selector);
  }

  static qsa(selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
  }

  static setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value || "-";
  }
}

// Basic modal wrapper with open/close and backdrop handling.
class Modal {
  constructor(element, { lockScroll = false, hideOnClose = false, hideClass = "hidden" } = {}) {
    this.element = element;
    this.lockScroll = lockScroll;
    this.hideOnClose = hideOnClose;
    this.hideClass = hideClass;
  }

  open() {
    if (!this.element) return;
    this.element.classList.add("show");
    if (this.hideOnClose) this.element.classList.remove(this.hideClass);
    if (this.lockScroll) document.body.style.overflow = "hidden";
  }

  close() {
    if (!this.element) return;
    this.element.classList.remove("show");
    if (this.hideOnClose) this.element.classList.add(this.hideClass);
    if (this.lockScroll) document.body.style.overflow = "";
  }

  bindBackdropClose() {
    if (!this.element) return;
    this.element.addEventListener("click", (event) => {
      if (event.target === this.element) this.close();
    });
  }
}

// Tracks multiple modals so ESC/backdrop can close consistently.
class ModalManager {
  constructor() {
    this.modals = [];
  }

  register(modal) {
    if (!modal) return;
    this.modals.push(modal);
    modal.bindBackdropClose();
  }

  closeAll() {
    this.modals.forEach((modal) => modal.close());
  }
}

// Bookings domain: list rendering, details modal, and status updates.
class BookingManager {
  constructor({ db }) {
    this.db = db;
    this.cache = new Map();
    this.unsub = null;
    this.detailsModal = null;
  }

  setDetailsModal(modal) {
    this.detailsModal = modal;
  }

  openDetails(bookingId) {
    if (bookingId && this.cache.has(bookingId)) {
      this.fillDetailsModal(this.cache.get(bookingId));
    }
    if (this.detailsModal) this.detailsModal.open();
  }

  async updateStatus(bookingId, status) {
    try {
      await updateDoc(doc(this.db, "bookings", bookingId), { status });
    } catch (error) {
      console.error("Failed to update booking status:", error);
      alert("Unable to update booking status. Please try again.");
    }
  }

  fillDetailsModal(booking) {
    Dom.setText("detailName", booking.userName || "-");
    Dom.setText("detailEmail", booking.userEmail || "-");
    Dom.setText(
      "detailUserId",
      booking.userId ? `#${booking.userId.slice(0, 6).toUpperCase()}` : "-"
    );
    Dom.setText("detailContact", booking.contact || "-");
    Dom.setText("detailDate", AppUtils.formatDate(booking.date || booking.seminarDate));
    Dom.setText("detailTime", booking.timeRange || booking.seminarTime || "-");

    const locationDetails = AppUtils.getLocationDetails(booking);
    Dom.setText("detailLocation", locationDetails.primary);
    Dom.setText("detailCity", locationDetails.secondary);

    Dom.setText(
      "detailBudget",
      booking.budget || (booking.bookingType === "popup" ? "N/A (Popup Invitation)" : "-")
    );
    Dom.setText("detailNotes", booking.notes || "-");

    const acceptBtn = document.getElementById("detailAccept");
    const declineBtn = document.getElementById("detailDecline");

    if (acceptBtn) acceptBtn.onclick = () => this.updateStatus(booking.id, "approved");
    if (declineBtn) declineBtn.onclick = () => this.updateStatus(booking.id, "declined");
  }

  renderRequestList(listEl, bookings, type) {
    if (!listEl) return;
    listEl.innerHTML = "";

    if (!bookings.length) {
      const empty = document.createElement("div");
      empty.className = "request-card";
      empty.innerHTML = `<div class="request-left"><h3>No ${AppUtils.getTypeLabel(
        type
      )} requests yet</h3><p class="note">New requests will show up here.</p></div>`;
      listEl.appendChild(empty);
      return;
    }

    bookings.forEach((booking) => {
      const card = document.createElement("div");
      card.className = type === "seminar" ? "request-card seminar-card" : "request-card";

      const left = document.createElement("div");
      left.className = "request-left";

      const badge = document.createElement("span");
      badge.className = `type-badge ${type}`;
      badge.textContent = AppUtils.getTypeLabel(type).toUpperCase();

      const status = document.createElement("span");
      status.className = `status ${AppUtils.isPendingStatus(booking.status) ? "pending" : "waiting"}`;
      status.textContent = AppUtils.getStatusLabel(booking.status);

      const title = document.createElement("h3");
      title.textContent =
        booking.seminarTitle ||
        booking.eventTitle ||
        booking.popupTitle ||
        `${AppUtils.getTypeLabel(type)} Booking`;

      const client = document.createElement("p");
      client.textContent = booking.userName
        ? `Client: ${booking.userName}`
        : booking.userEmail
        ? `Client: ${booking.userEmail}`
        : "Client: -";

      const location = document.createElement("p");
      location.textContent = `Location: ${AppUtils.getLocationSummary(booking)}`;

      const date = document.createElement("p");
      date.textContent = `Date: ${AppUtils.formatDate(booking.date || booking.seminarDate)}`;

      const note = document.createElement("p");
      note.className = "note";
      note.textContent = booking.paymentStatus
        ? `Payment: ${AppUtils.getStatusLabel(booking.paymentStatus)}`
        : booking.budget
        ? `Budget: ${booking.budget}`
        : "Status: awaiting review";

      left.append(badge, status, title, client, location, date, note);

      const actions = document.createElement("div");
      actions.className = "request-actions";

      const viewBtn = document.createElement("button");
      viewBtn.className = "btn view";
      viewBtn.textContent = "View Details";
      viewBtn.addEventListener("click", () => {
        this.fillDetailsModal(booking);
        if (this.detailsModal) this.detailsModal.open();
      });

      actions.appendChild(viewBtn);

      if (AppUtils.isPendingStatus(booking.status)) {
        const declineBtn = document.createElement("button");
        declineBtn.className = "btn decline";
        declineBtn.textContent = "Decline";
        declineBtn.addEventListener("click", () => this.updateStatus(booking.id, "declined"));

        const acceptBtn = document.createElement("button");
        acceptBtn.className = "btn accept";
        acceptBtn.textContent = "Approve";
        acceptBtn.addEventListener("click", () => this.updateStatus(booking.id, "approved"));

        actions.append(declineBtn, acceptBtn);
      }

      card.append(left, actions);
      listEl.appendChild(card);
    });
  }

  updateStats(bookings) {
    const totalEl = document.getElementById("stat-total");
    const upcomingEl = document.getElementById("stat-upcoming");
    const pendingEl = document.getElementById("stat-pending");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcoming = bookings.filter((booking) => {
      const date = AppUtils.parseDate(booking.date || booking.seminarDate);
      return date && date >= today;
    });

    const pending = bookings.filter((booking) => AppUtils.isPendingStatus(booking.status));

    if (totalEl) totalEl.textContent = bookings.length;
    if (upcomingEl) upcomingEl.textContent = upcoming.length;
    if (pendingEl) pendingEl.textContent = pending.length;
  }

  updateRecentActivity(bookings) {
    const list = document.getElementById("recentActivity");
    if (!list) return;

    list.innerHTML = "";
    const recent = bookings.slice(0, 5);

    if (!recent.length) {
      const item = document.createElement("li");
      item.textContent = "No recent activity yet.";
      list.appendChild(item);
      return;
    }

    recent.forEach((booking) => {
      const item = document.createElement("li");
      item.textContent = `${AppUtils.getTypeLabel(booking.bookingType)} booking - ${AppUtils.getStatusLabel(
        booking.status
      )} - ${AppUtils.formatDate(booking.date || booking.seminarDate)}`;
      list.appendChild(item);
    });
  }

  updateSectionCounts(grouped) {
    const popupCountLabel = document.getElementById("popupCountLabel");
    const eventCountLabel = document.getElementById("eventCountLabel");
    const seminarCountLabel = document.getElementById("seminarCountLabel");
    const popupTotalCount = document.getElementById("popupTotalCount");
    const popupPendingCount = document.getElementById("popupPendingCount");
    const popupAcceptedCount = document.getElementById("popupAcceptedCount");
    const popupDeclinedCount = document.getElementById("popupDeclinedCount");

    if (popupCountLabel) {
      const pendingPopup = grouped.popup.filter((item) => AppUtils.isPendingStatus(item.status)).length;
      popupCountLabel.textContent = `${pendingPopup} pending`;
    }
    if (eventCountLabel) eventCountLabel.textContent = `${grouped.event.length} total`;
    if (seminarCountLabel) seminarCountLabel.textContent = `${grouped.seminar.length} seminars`;

    const badgePopup = document.getElementById("badge-popup");
    const badgeEvent = document.getElementById("badge-event");
    const badgeSeminar = document.getElementById("badge-seminar");

    if (badgePopup) badgePopup.textContent = grouped.popup.length;
    if (badgeEvent) badgeEvent.textContent = grouped.event.length;
    if (badgeSeminar) badgeSeminar.textContent = grouped.seminar.length;

    if (popupTotalCount) popupTotalCount.textContent = grouped.popup.length;
    if (popupPendingCount) {
      popupPendingCount.textContent = grouped.popup.filter((item) => AppUtils.isPendingStatus(item.status)).length;
    }
    if (popupAcceptedCount) {
      popupAcceptedCount.textContent = grouped.popup.filter((item) => AppUtils.isAcceptedStatus(item.status)).length;
    }
    if (popupDeclinedCount) {
      popupDeclinedCount.textContent = grouped.popup.filter((item) => item.status === "declined").length;
    }

    const eventTotalCount = document.getElementById("eventTotalCount");
    const eventPendingCount = document.getElementById("eventPendingCount");
    const eventAwaitingCount = document.getElementById("eventAwaitingCount");
    const eventReviewCount = document.getElementById("eventReviewCount");

    if (eventTotalCount) eventTotalCount.textContent = grouped.event.length;
    if (eventPendingCount) {
      eventPendingCount.textContent = grouped.event.filter((item) => AppUtils.isPendingStatus(item.status)).length;
    }
    if (eventAwaitingCount) {
      eventAwaitingCount.textContent = grouped.event.filter((item) => item.status === "awaiting_payment").length;
    }
    if (eventReviewCount) {
      eventReviewCount.textContent = grouped.event.filter((item) => item.status === "payment_submitted").length;
    }
  }

  renderBookings(bookings) {
    const grouped = {
      popup: [],
      event: [],
      seminar: [],
    };

    bookings.forEach((booking) => {
      const type = booking.bookingType || "popup";
      if (grouped[type]) grouped[type].push(booking);
    });

    this.updateStats(bookings);
    this.updateRecentActivity(bookings);
    this.updateSectionCounts(grouped);

    this.renderRequestList(document.getElementById("popupRequestList"), grouped.popup, "popup");
    this.renderRequestList(document.getElementById("eventRequestList"), grouped.event, "event");
    this.renderRequestList(document.getElementById("seminarRequestList"), grouped.seminar, "seminar");
  }

  startListener() {
    if (this.unsub) return;

    const bookingsRef = collection(this.db, "bookings");
    const bookingsQuery = query(bookingsRef, orderBy("timestamp", "desc"));

    this.unsub = onSnapshot(bookingsQuery, (snapshot) => {
      this.cache.clear();
      const bookings = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const record = { id: docSnap.id, ...data };
        this.cache.set(docSnap.id, record);
        return record;
      });
      this.renderBookings(bookings);
    });
  }
}

// Seminar catalog + form workflow (create/edit/delete + image upload).
class SeminarManager {
  constructor({ db, storage }) {
    this.db = db;
    this.storage = storage;
    this.cache = new Map();
    this.unsub = null;
    this.editingId = null;

    this.form = null;
    this.submitBtn = null;
    this.cancelBtn = null;
    this.titleInput = null;
    this.dateInput = null;
    this.timeInput = null;
    this.locationInput = null;
    this.imageInput = null;
    this.imagePreview = null;
    this.descInput = null;
  }

  initUI() {
    this.form = document.getElementById("seminarForm");
    this.submitBtn = document.getElementById("seminarSubmitBtn");
    this.cancelBtn = document.getElementById("seminarCancelBtn");
    this.titleInput = document.getElementById("seminarTitleInput");
    this.dateInput = document.getElementById("seminarDateInput");
    this.timeInput = document.getElementById("seminarTimeInput");
    this.locationInput = document.getElementById("seminarLocationInput");
    this.imageInput = document.getElementById("seminarImageInput");
    this.imagePreview = document.getElementById("seminarImagePreview");
    this.descInput = document.getElementById("seminarDescInput");

    if (this.imageInput && this.imagePreview) {
      this.imageInput.addEventListener("change", () => {
        const file = this.imageInput.files?.[0];
        this.imagePreview.src = file ? URL.createObjectURL(file) : "images/event1.jpg";
      });
    }

    if (this.cancelBtn) {
      this.cancelBtn.addEventListener("click", () => this.resetForm());
    }

    if (this.form) {
      this.form.addEventListener("submit", (event) => this.handleSubmit(event));
    }
  }

  resetForm() {
    this.editingId = null;
    if (this.form) this.form.reset();
    if (this.submitBtn) this.submitBtn.textContent = "Create Seminar";
    if (this.cancelBtn) this.cancelBtn.hidden = true;
    if (this.imagePreview) this.imagePreview.src = "images/event1.jpg";
  }

  async handleSubmit(event) {
    event.preventDefault();

    const title = this.titleInput?.value?.trim();
    const date = this.dateInput?.value;

    if (!title || !date) {
      alert("Please fill in the seminar title and date.");
      return;
    }

    const payload = {
      title,
      date,
      time: this.timeInput?.value?.trim() || "",
      location: this.locationInput?.value?.trim() || "",
      description: this.descInput?.value?.trim() || "",
      image: "",
      updatedAt: serverTimestamp(),
    };

    try {
      const imageFile = this.imageInput?.files?.[0];
      const existingImage = this.editingId ? this.cache.get(this.editingId)?.image : "";

      if (this.editingId) {
        let imageUrl = existingImage || "";
        if (imageFile) {
          const path = `seminars/${this.editingId}/${imageFile.name}`;
          const fileRef = storageRef(this.storage, path);
          await uploadBytes(fileRef, imageFile);
          imageUrl = await getDownloadURL(fileRef);
        }
        await updateDoc(doc(this.db, "seminars", this.editingId), {
          ...payload,
          image: imageUrl,
        });
      } else {
        const docRef = await addDoc(collection(this.db, "seminars"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        if (imageFile) {
          const path = `seminars/${docRef.id}/${imageFile.name}`;
          const fileRef = storageRef(this.storage, path);
          await uploadBytes(fileRef, imageFile);
          const imageUrl = await getDownloadURL(fileRef);
          await updateDoc(doc(this.db, "seminars", docRef.id), { image: imageUrl });
        }
      }
      this.resetForm();
    } catch (error) {
      console.error("Failed to save seminar:", error);
      alert("Unable to save seminar. Please try again.");
    }
  }

  startEdit(seminarId) {
    const seminar = this.cache.get(seminarId);
    if (!seminar) return;

    this.editingId = seminarId;
    if (this.titleInput) this.titleInput.value = seminar.title || "";
    if (this.dateInput) this.dateInput.value = seminar.date || "";
    if (this.timeInput) this.timeInput.value = seminar.time || "";
    if (this.locationInput) this.locationInput.value = seminar.location || "";
    if (this.imageInput) this.imageInput.value = "";
    if (this.imagePreview) this.imagePreview.src = seminar.image || "images/event1.jpg";
    if (this.descInput) this.descInput.value = seminar.description || "";

    if (this.submitBtn) this.submitBtn.textContent = "Update Seminar";
    if (this.cancelBtn) this.cancelBtn.hidden = false;
  }

  async delete(seminarId) {
    if (!confirm("Delete this seminar? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(this.db, "seminars", seminarId));
      if (this.editingId === seminarId) this.resetForm();
    } catch (error) {
      console.error("Failed to delete seminar:", error);
      alert("Unable to delete seminar. Please try again.");
    }
  }

  renderCatalog(seminars) {
    const list = document.getElementById("seminarCatalogList");
    const countLabel = document.getElementById("seminarCatalogCount");

    if (countLabel) countLabel.textContent = `${seminars.length} seminars`;
    if (!list) return;

    list.innerHTML = "";

    if (!seminars.length) {
      const empty = document.createElement("div");
      empty.className = "seminar-catalog-item";
      empty.innerHTML =
        "<div class=\"seminar-catalog-info\"><h4>No seminars yet</h4><p class=\"seminar-catalog-meta\">Create your first seminar to show on the customer side.</p></div>";
      list.appendChild(empty);
      return;
    }

    seminars.forEach((seminar) => {
      const item = document.createElement("div");
      item.className = "seminar-catalog-item";

      const info = document.createElement("div");
      info.className = "seminar-catalog-info";

      const status = document.createElement("span");
      status.className = `seminar-status ${AppUtils.isPastSeminar(seminar) ? "past" : "upcoming"}`;
      status.textContent = AppUtils.isPastSeminar(seminar) ? "Past" : "Upcoming";

      const title = document.createElement("h4");
      title.textContent = seminar.title || "Untitled seminar";

      const meta = document.createElement("p");
      meta.className = "seminar-catalog-meta";
      const dateLabel = AppUtils.formatDate(seminar.date);
      const timeLabel = seminar.time ? ` - ${seminar.time}` : "";
      const locationLabel = seminar.location ? ` - ${seminar.location}` : "";
      meta.textContent = `${dateLabel}${timeLabel}${locationLabel}`;

      const vibe = document.createElement("p");
      vibe.className = "seminar-catalog-meta";
      vibe.textContent = seminar.vibe ? `Vibe: ${seminar.vibe}` : "Vibe: -";

      info.append(status, title, meta, vibe);

      const actions = document.createElement("div");
      actions.className = "seminar-catalog-actions";

      const editBtn = document.createElement("button");
      editBtn.className = "btn view";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => window.startSeminarEdit(seminar.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "btn decline";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => window.deleteSeminar(seminar.id));

      actions.append(editBtn, deleteBtn);

      item.append(info, actions);
      list.appendChild(item);
    });
  }

  startListener() {
    if (this.unsub) return;

    const seminarsRef = collection(this.db, "seminars");
    const seminarsQuery = query(seminarsRef, orderBy("date", "desc"));

    this.unsub = onSnapshot(seminarsQuery, (snapshot) => {
      this.cache.clear();
      const seminars = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const record = { id: docSnap.id, ...data };
        this.cache.set(docSnap.id, record);
        return record;
      });
      this.renderCatalog(seminars);
    });
  }
}

// Flower catalog + render options for packages.
class FlowerManager {
  constructor({ db }) {
    this.db = db;
    this.cache = new Map();
    this.unsub = null;

    this.form = null;
    this.submitBtn = null;
    this.nameInput = null;
    this.typeInput = null;
    this.activeInput = null;
    this.listEl = null;
    this.countLabel = null;
    this.optionsEl = null;
  }

  initUI() {
    this.form = document.getElementById("flowerForm");
    this.submitBtn = document.getElementById("flowerSubmitBtn");
    this.nameInput = document.getElementById("flowerNameInput");
    this.typeInput = document.getElementById("flowerTypeInput");
    this.activeInput = document.getElementById("flowerActiveInput");
    this.listEl = document.getElementById("flowerList");
    this.countLabel = document.getElementById("flowerCountLabel");
    this.optionsEl = document.getElementById("packageFlowerOptions");

    if (this.form) {
      this.form.addEventListener("submit", (event) => this.handleSubmit(event));
    }
  }

  getSelectedIds() {
    if (!this.optionsEl) return [];
    return Array.from(this.optionsEl.querySelectorAll("input[type=\"checkbox\"]:checked")).map(
      (input) => input.value
    );
  }

  renderOptions(selectedIds = []) {
    if (!this.optionsEl) return;
    this.optionsEl.innerHTML = "";

    const flowers = Array.from(this.cache.values()).sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""))
    );

    if (!flowers.length) {
      const empty = document.createElement("div");
      empty.className = "package-meta";
      empty.textContent = "No flowers available yet. Add flowers in the catalog.";
      this.optionsEl.appendChild(empty);
      return;
    }

    flowers.forEach((flower) => {
      const option = document.createElement("label");
      option.className = "flower-option";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = flower.id;
      checkbox.checked = selectedIds.includes(flower.id);

      const name = document.createElement("span");
      const typeLabel = flower.type === "filler" ? "Filler" : "Main";
      name.textContent = `${flower.name || "Unnamed flower"} (${typeLabel})`;

      option.append(checkbox, name);
      this.optionsEl.appendChild(option);
    });
  }

  renderList(flowers) {
    if (this.countLabel) this.countLabel.textContent = `${flowers.length} flowers`;
    if (!this.listEl) return;

    this.listEl.innerHTML = "";

    if (!flowers.length) {
      const empty = document.createElement("div");
      empty.className = "package-item";
      empty.innerHTML =
        "<div class=\"package-info\"><h4>No flowers yet</h4><p class=\"package-meta\">Add flowers so admins can assign them to packages.</p></div>";
      this.listEl.appendChild(empty);
      return;
    }

    flowers.forEach((flower) => {
      const item = document.createElement("div");
      item.className = "package-item";

      const info = document.createElement("div");
      info.className = "package-info";

      const status = document.createElement("span");
      status.className = `package-status ${flower.active === false ? "inactive" : "active"}`;
      status.textContent = flower.active === false ? "Inactive" : "Active";

      const title = document.createElement("h4");
      const typeLabel = flower.type === "filler" ? "Filler" : "Main";
      title.textContent = `${flower.name || "Unnamed flower"} (${typeLabel})`;

      info.append(status, title);

      const actions = document.createElement("div");
      actions.className = "package-actions";

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "btn decline";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => window.deleteFlower(flower.id));

      actions.append(deleteBtn);

      item.append(info, actions);
      this.listEl.appendChild(item);
    });
  }

  async handleSubmit(event) {
    event.preventDefault();

    const name = this.nameInput?.value?.trim();
    const type = this.typeInput?.value || "main";

    if (!name) {
      alert("Please enter a flower name.");
      return;
    }

    const payload = {
      name,
      type,
      active: this.activeInput?.checked ?? true,
      createdAt: serverTimestamp(),
    };

    try {
      await addDoc(collection(this.db, "flowers"), payload);
      if (this.form) this.form.reset();
      if (this.activeInput) this.activeInput.checked = true;
      if (this.submitBtn) this.submitBtn.textContent = "Add Flower";
    } catch (error) {
      console.error("Failed to add flower:", error);
      alert("Unable to add flower. Please try again.");
    }
  }

  async delete(flowerId) {
    if (!confirm("Delete this flower? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(this.db, "flowers", flowerId));
    } catch (error) {
      console.error("Failed to delete flower:", error);
      alert("Unable to delete flower. Please try again.");
    }
  }

  startListener() {
    if (this.unsub) return;

    const flowersRef = collection(this.db, "flowers");
    const flowersQuery = query(flowersRef, orderBy("name", "asc"));

    this.unsub = onSnapshot(flowersQuery, (snapshot) => {
      this.cache.clear();
      const flowers = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const record = { id: docSnap.id, ...data };
        this.cache.set(docSnap.id, record);
        return record;
      });
      this.renderList(flowers);
      this.renderOptions(this.getSelectedIds());
    });
  }
}

// Package catalog + form workflow; depends on FlowerManager for options.
class PackageManager {
  constructor({ db, flowerManager }) {
    this.db = db;
    this.flowerManager = flowerManager;
    this.cache = new Map();
    this.unsub = null;
    this.editingId = null;

    this.form = null;
    this.submitBtn = null;
    this.cancelBtn = null;
    this.nameInput = null;
    this.priceInput = null;
    this.paxInput = null;
    this.mainFlowersInput = null;
    this.fillersInput = null;
    this.activeInput = null;
  }

  initUI() {
    this.form = document.getElementById("packageForm");
    this.submitBtn = document.getElementById("packageSubmitBtn");
    this.cancelBtn = document.getElementById("packageCancelBtn");
    this.nameInput = document.getElementById("packageNameInput");
    this.priceInput = document.getElementById("packagePriceInput");
    this.paxInput = document.getElementById("packagePaxInput");
    this.mainFlowersInput = document.getElementById("packageMainFlowersInput");
    this.fillersInput = document.getElementById("packageFillersInput");
    this.activeInput = document.getElementById("packageActiveInput");

    if (this.cancelBtn) {
      this.cancelBtn.addEventListener("click", () => this.resetForm());
    }

    if (this.form) {
      this.form.addEventListener("submit", (event) => this.handleSubmit(event));
    }
  }

  resetForm() {
    this.editingId = null;
    if (this.form) this.form.reset();
    if (this.activeInput) this.activeInput.checked = true;
    if (this.submitBtn) this.submitBtn.textContent = "Create Package";
    if (this.cancelBtn) this.cancelBtn.hidden = true;
    this.flowerManager.renderOptions([]);
  }

  async handleSubmit(event) {
    event.preventDefault();

    const name = this.nameInput?.value?.trim();
    const priceValue = this.priceInput?.value;
    const paxValue = this.paxInput?.value;
    const price = Number(priceValue);
    const pax = Number(paxValue);
    const mainFlowersValue = this.mainFlowersInput?.value;
    const fillersValue = this.fillersInput?.value;
    const mainFlowers = Number(mainFlowersValue);
    const fillers = Number(fillersValue);

    if (!name || !priceValue || !paxValue || price <= 0 || pax <= 0) {
      alert("Please fill in the package name, price, and pax.");
      return;
    }

    const payload = {
      name,
      price,
      pax,
      mainFlowers: Number.isFinite(mainFlowers) ? mainFlowers : 0,
      fillers: Number.isFinite(fillers) ? fillers : 0,
      allowedFlowerIds: this.flowerManager.getSelectedIds(),
      active: this.activeInput?.checked ?? true,
      updatedAt: serverTimestamp(),
    };

    try {
      if (this.editingId) {
        await updateDoc(doc(this.db, "packages", this.editingId), payload);
      } else {
        await addDoc(collection(this.db, "packages"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      this.resetForm();
    } catch (error) {
      console.error("Failed to save package:", error);
      alert("Unable to save package. Please try again.");
    }
  }

  startEdit(packageId) {
    const pkg = this.cache.get(packageId);
    if (!pkg) return;

    this.editingId = packageId;
    if (this.nameInput) this.nameInput.value = pkg.name || "";
    if (this.priceInput) this.priceInput.value = pkg.price ?? "";
    if (this.paxInput) this.paxInput.value = pkg.pax ?? "";
    if (this.mainFlowersInput) this.mainFlowersInput.value = pkg.mainFlowers ?? "";
    if (this.fillersInput) this.fillersInput.value = pkg.fillers ?? "";
    if (this.activeInput) this.activeInput.checked = pkg.active !== false;
    this.flowerManager.renderOptions(pkg.allowedFlowerIds || []);

    if (this.submitBtn) this.submitBtn.textContent = "Update Package";
    if (this.cancelBtn) this.cancelBtn.hidden = false;
  }

  async delete(packageId) {
    if (!confirm("Delete this package? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(this.db, "packages", packageId));
      if (this.editingId === packageId) this.resetForm();
    } catch (error) {
      console.error("Failed to delete package:", error);
      alert("Unable to delete package. Please try again.");
    }
  }

  renderList(packages) {
    const list = document.getElementById("packageList");
    const countLabel = document.getElementById("packageCountLabel");

    if (countLabel) countLabel.textContent = `${packages.length} packages`;
    if (!list) return;

    list.innerHTML = "";

    if (!packages.length) {
      const empty = document.createElement("div");
      empty.className = "package-item";
      empty.innerHTML =
        "<div class=\"package-info\"><h4>No packages yet</h4><p class=\"package-meta\">Create your first package to show on the customer side.</p></div>";
      list.appendChild(empty);
      return;
    }

    packages.forEach((pkg) => {
      const item = document.createElement("div");
      item.className = "package-item";

      const info = document.createElement("div");
      info.className = "package-info";

      const status = document.createElement("span");
      status.className = `package-status ${pkg.active === false ? "inactive" : "active"}`;
      status.textContent = pkg.active === false ? "Inactive" : "Active";

      const title = document.createElement("h4");
      title.textContent = pkg.name || "Untitled package";

      const meta = document.createElement("p");
      meta.className = "package-meta";
      const priceLabel = AppUtils.formatCurrency(pkg.price);
      const paxLabel = pkg.pax ? ` - ${pkg.pax} pax` : "";
      meta.textContent = `${priceLabel}${paxLabel}`;

      const inclusions = document.createElement("p");
      inclusions.className = "package-meta";
      const mainFlowers = Number(pkg.mainFlowers || 0);
      const fillers = Number(pkg.fillers || 0);
      const inclusionsText =
        mainFlowers || fillers
          ? `Inclusions: ${mainFlowers} main flowers + ${fillers} fillers`
          : "Inclusions: -";
      inclusions.textContent = inclusionsText;

      info.append(status, title, meta, inclusions);

      const actions = document.createElement("div");
      actions.className = "package-actions";

      const editBtn = document.createElement("button");
      editBtn.className = "btn view";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => window.startPackageEdit(pkg.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "btn decline";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => window.deletePackage(pkg.id));

      actions.append(editBtn, deleteBtn);

      item.append(info, actions);
      list.appendChild(item);
    });
  }

  startListener() {
    if (this.unsub) return;

    const packagesRef = collection(this.db, "packages");
    const packagesQuery = query(packagesRef, orderBy("price", "asc"));

    this.unsub = onSnapshot(packagesQuery, (snapshot) => {
      this.cache.clear();
      const packages = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const record = { id: docSnap.id, ...data };
        this.cache.set(docSnap.id, record);
        return record;
      });
      this.renderList(packages);
    });
  }
}

// App-level coordinator for UI wiring, auth gating, and listeners.
class DashboardApp {
  constructor({ auth, db, storage }) {
    this.auth = auth;
    this.db = db;
    this.storage = storage;

    this.uiReady = false;
    this.isAuthorized = false;

    this.modalManager = new ModalManager();
    this.bookingManager = new BookingManager({ db });
    this.seminarManager = new SeminarManager({ db, storage });
    this.flowerManager = new FlowerManager({ db });
    this.packageManager = new PackageManager({ db, flowerManager: this.flowerManager });
  }

  initUI() {
    this.bindModals();
    this.bindNav();
    this.bindSignOut();
    this.bindSeminarApplicantsView();

    this.seminarManager.initUI();
    this.flowerManager.initUI();
    this.packageManager.initUI();

    this.uiReady = true;
    this.tryStart();
  }

  setAuthorized() {
    this.isAuthorized = true;
    AppUtils.setVisibility(true);
    this.tryStart();
  }

  tryStart() {
    if (!this.uiReady || !this.isAuthorized) return;
    this.bookingManager.startListener();
    this.seminarManager.startListener();
    this.packageManager.startListener();
    this.flowerManager.startListener();
  }

  bindModals() {
    const bookingModalEl = document.getElementById("bookingModal");
    const detailsModalEl = document.getElementById("detailsModal");
    const seminarDetailsEl =
      document.getElementById("seminarDetailsModal") || document.getElementById("seminarModal");

    const bookingModal = new Modal(bookingModalEl, { lockScroll: true });
    const detailsModal = new Modal(detailsModalEl);
    const seminarModal = new Modal(seminarDetailsEl, {
      lockScroll: true,
      hideOnClose: true,
    });

    this.modalManager.register(bookingModal);
    this.modalManager.register(detailsModal);
    this.modalManager.register(seminarModal);

    this.bookingManager.setDetailsModal(detailsModal);

    window.openModal = () => bookingModal.open();
    window.closeModal = () => bookingModal.close();
    window.openDetailsModal = (id) => this.bookingManager.openDetails(id);
    window.closeDetailsModal = () => detailsModal.close();
    window.openSeminarModal = () => seminarModal.open();
    window.closeSeminarModal = () => seminarModal.close();
    window.openSeminarDetails = window.openSeminarModal;
    window.closeSeminarDetails = window.closeSeminarModal;

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.modalManager.closeAll();
    });
  }

  bindNav() {
    const navLinks = Dom.qsa(".nav-link[data-section]");
    const sections = Dom.qsa(".request-section");

    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        const targetId = link.dataset.section;

        sections.forEach((section) => {
          section.hidden = true;
        });
        navLinks.forEach((btn) => btn.classList.remove("active"));

        const targetSection = document.getElementById(targetId);
        if (targetSection) targetSection.hidden = false;

        link.classList.add("active");
      });
    });
  }

  bindSignOut() {
    const signOutButton = Dom.qs(".signout-btn");
    if (signOutButton) {
      signOutButton.addEventListener("click", () => window.signOut());
    }
  }

  bindSeminarApplicantsView() {
    window.viewSeminarApplicants = () => {
      const grid = Dom.qs(".seminar-grid");
      const applicants = document.getElementById("seminar-applicants");

      if (grid) grid.hidden = true;
      if (applicants) applicants.hidden = false;
    };

    window.backToSeminars = () => {
      const grid = Dom.qs(".seminar-grid");
      const applicants = document.getElementById("seminar-applicants");

      if (applicants) applicants.hidden = true;
      if (grid) grid.hidden = false;
    };
  }
}

const dashboardApp = new DashboardApp({ auth, db, storage });

AppUtils.setVisibility(false);

// Gate the UI behind admin auth.
onAuthStateChanged(auth, (user) => {
  verifyAdminAccess(user).catch((error) => {
    console.error("Admin check failed:", error);
    alert("Unable to verify admin access. Please try again.");
    AppUtils.redirectTo("homepage.html");
  });
});

// Admin check drives the rest of the app start-up.
async function verifyAdminAccess(user) {
  if (!user) {
    AppUtils.redirectTo("Login_Register.html");
    return;
  }

  const adminRef = doc(db, "admins", user.uid);
  const adminSnap = await getDoc(adminRef);

  if (!adminSnap.exists()) {
    alert("Access denied. Admins only.");
    AppUtils.redirectTo("homepage.html");
    return;
  }

  dashboardApp.setAuthorized();
}

document.addEventListener("DOMContentLoaded", () => {
  dashboardApp.initUI();
});

// Keep existing global hooks used by the HTML.
window.signOut = async () => {
  if (!confirm("Are you sure you want to sign out?")) return;
  await firebaseSignOut(auth);
  AppUtils.redirectTo("Login_Register.html");
};

window.acceptBooking = (id) => {
  console.log("Accepted booking:", id);
};

window.declineBooking = (id) => {
  console.log("Declined booking:", id);
};

window.startSeminarEdit = (seminarId) => {
  dashboardApp.seminarManager.startEdit(seminarId);
};

window.deleteSeminar = async (seminarId) => {
  await dashboardApp.seminarManager.delete(seminarId);
};

window.startPackageEdit = (packageId) => {
  dashboardApp.packageManager.startEdit(packageId);
};

window.deletePackage = async (packageId) => {
  await dashboardApp.packageManager.delete(packageId);
};

window.deleteFlower = async (flowerId) => {
  await dashboardApp.flowerManager.delete(flowerId);
};

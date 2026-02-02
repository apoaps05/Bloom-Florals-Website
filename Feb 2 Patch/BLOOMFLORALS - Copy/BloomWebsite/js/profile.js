// ===============================
// FIREBASE IMPORTS
// ===============================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b",
  measurementId: "G-7589NPXMWL"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ===============================
// DOM REFERENCES
// ===============================
const editBtn = document.getElementById('editProfileBtn');
const saveBtn = document.getElementById('saveProfileBtn');
const cancelBtn = document.getElementById('cancelProfileBtn');
const actions = document.getElementById('profileActions');

const nameText = document.getElementById('nameText');
const nameInput = document.getElementById('nameInput');
const contactText = document.getElementById('contactText');
const contactInput = document.getElementById('contactInput');
const profileCard = document.getElementById('profile');

const profileDisplayName = document.getElementById('profileDisplayName');
const profileDisplayEmail = document.getElementById('profileDisplayEmail');
const emailText = document.getElementById('emailText');
const navbarName = document.querySelector('.profile-name');
const NAVBAR_LABEL = 'Profile';

const navButtons = document.querySelectorAll('.profile-nav button');
const sections = document.querySelectorAll('.profile-section');

const detailsModal = document.getElementById('detailsModal');
const closeDetailsModal = document.getElementById('closeModal');
const modalTitle = document.getElementById('modalTitle');
const modalDate = document.getElementById('modalDate');
const modalLocation = document.getElementById('modalLocation');
const modalDescription = document.getElementById('modalDescription');

const cancelModal = document.getElementById('cancelModal');
const closeCancelModal = document.getElementById('closeCancelModal');
const backBtn = document.getElementById('backBtn');
const confirmCancel = document.getElementById('confirmCancel');
const openCancelModal = document.getElementById('openCancelModal');

const bookingsSection = document.getElementById('bookings');
const bookingsOngoing = document.getElementById('bookingOngoing');
const bookingsPast = document.getElementById('bookingPast');
const bookingsEmpty = document.getElementById('bookingsEmpty');
const bookingsLoading = document.getElementById('bookingsLoading');
const ongoingGroup = document.getElementById('ongoingGroup');
const pastGroup = document.getElementById('pastGroup');
const ongoingCount = document.getElementById('ongoingCount');
const pastCount = document.getElementById('pastCount');

const markAllReadBtn = document.getElementById('markAllReadBtn');
const notificationList = document.getElementById('notificationList');
const notificationEmpty = document.getElementById('notificationEmpty');
const notifBadge = document.getElementById('notifBadge');

let originalName = '';
let originalContact = '';
let activeBookingId = null;
let bookingCache = new Map();
let bookingUnsub = null;
let currentUserId = null;
let latestBookings = [];
let currentNotifications = [];

const initializeProfileEditState = () => {
  if (actions) actions.hidden = true;
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.classList.remove('active');
  }
  if (cancelBtn) cancelBtn.disabled = true;
};

if (openCancelModal) {
  openCancelModal.hidden = true;
}

initializeProfileEditState();

const setText = (el, value) => {
  if (el) el.textContent = value;
};

const setValue = (el, value) => {
  if (el) el.value = value;
};

const setProfileDisplay = ({ displayName, email, contact }) => {
  const headerName = displayName || email || 'Profile';

  setText(profileDisplayName, headerName);
  setText(profileDisplayEmail, email || '');
  setText(emailText, email || '');

  setText(nameText, displayName || '');
  setValue(nameInput, displayName || '');

  setText(contactText, contact || '');
  setValue(contactInput, contact || '');

  if (navbarName) navbarName.textContent = NAVBAR_LABEL;
};

const setHidden = (el, hidden) => {
  if (el) el.hidden = hidden;
};

const normalizeStatus = (status) =>
  typeof status === 'string' ? status.trim().toLowerCase() : '';

const parseDateValue = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateValue = (value) => {
  const date = parseDateValue(value);
  if (!date) return typeof value === 'string' && value.trim() ? value : '-';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const getTimestampMs = (booking) => {
  const ts = booking?.timestamp;
  if (!ts) return 0;
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
};

const getEventDateMs = (booking) => {
  const date = parseDateValue(booking?.date || booking?.seminarDate);
  return date ? date.getTime() : 0;
};

const getSortKey = (booking) => getEventDateMs(booking) || getTimestampMs(booking);

const isCancelledStatus = (status) =>
  status.includes('cancel') || status.includes('declined');

const formatStatusLabel = (status) => {
  if (!status) return 'Pending';
  const normalized = status.replace(/_/g, ' ');
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const isPastBooking = (booking) => {
  const status = normalizeStatus(booking?.status);
  if (isCancelledStatus(status)) return true;
  const eventDate = parseDateValue(booking?.date || booking?.seminarDate);
  if (!eventDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const normalizedDate = new Date(eventDate);
  normalizedDate.setHours(0, 0, 0, 0);
  return normalizedDate < today;
};

const getStatusPresentation = (booking) => {
  const status = normalizeStatus(booking?.status);
  if (isCancelledStatus(status)) {
    return { label: 'Cancelled', className: 'cancelled' };
  }
  if (isPastBooking(booking)) {
    return { label: 'Completed', className: 'completed' };
  }
  if (status) {
    return { label: formatStatusLabel(status), className: 'upcoming' };
  }
  return { label: 'Upcoming', className: 'upcoming' };
};

const getBookingTitle = (booking) => {
  if (booking?.bookingType === 'seminar') return booking.seminarTitle || 'Seminar Booking';
  if (booking?.bookingType === 'event') {
    if (booking.packageName) return `Event: ${booking.packageName}`;
    return booking.eventTitle || 'Event Booking';
  }
  if (booking?.bookingType === 'popup') return booking.popupTitle || 'Pop-up Booking';
  return booking?.eventTitle || booking?.popupTitle || 'Booking';
};

const getBookingDateTime = (booking) => {
  const dateLabel = formatDateValue(booking?.date || booking?.seminarDate);
  const timeLabel = booking?.timeRange || booking?.seminarTime || booking?.time || '';
  return timeLabel ? `${dateLabel} - ${timeLabel}` : dateLabel;
};

const getLocationSummary = (booking) => {
  if (booking?.seminarLocation) return booking.seminarLocation;
  const locationName = (booking?.locationName || '').trim();
  const city = (booking?.locationCity || booking?.city || '').trim();
  const province = (booking?.locationProvince || booking?.province || '').trim();
  const tail = [city, province].filter(Boolean).join(', ');
  if (locationName && tail) return `${locationName} - ${tail}`;
  return locationName || tail || 'TBA';
};

const getBookingDescription = (booking) => {
  const notes = (booking?.notes || booking?.locationNotes || '').trim();
  if (booking?.bookingType === 'seminar') {
    const payment = booking?.paymentStatus
      ? `Payment: ${formatStatusLabel(booking.paymentStatus)}.`
      : '';
    const title = booking?.seminarTitle ? `Seminar: ${booking.seminarTitle}.` : '';
    return [title, payment, notes ? `Notes: ${notes}` : ''].filter(Boolean).join(' ');
  }
  if (booking?.bookingType === 'event') {
    const packageName = booking?.packageName ? `Package: ${booking.packageName}.` : 'Event booking.';
    const pax = booking?.packagePax ? `Pax: ${booking.packagePax}.` : '';
    const flowers =
      Array.isArray(booking?.selectedFlowerNames) && booking.selectedFlowerNames.length
        ? `Flowers: ${booking.selectedFlowerNames.join(', ')}.`
        : '';
    const inclusions = booking?.packageInclusions ? `${booking.packageInclusions}.` : '';
    return [packageName, pax, inclusions, flowers, notes ? `Notes: ${notes}` : '']
      .filter(Boolean)
      .join(' ');
  }
  return notes ? `Notes: ${notes}` : 'Pop-up booking request.';
};

const canCancelBooking = (booking) => {
  const status = normalizeStatus(booking?.status);
  if (isCancelledStatus(status)) return false;
  const eventDate = parseDateValue(booking?.date || booking?.seminarDate);
  if (eventDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const normalizedDate = new Date(eventDate);
    normalizedDate.setHours(0, 0, 0, 0);
    if (normalizedDate < today) return false;
  }
  return true;
};

const sentenceCase = (label) =>
  label ? `${label.charAt(0).toLowerCase()}${label.slice(1)}` : label;

const getNotificationStorageKey = (userId) =>
  userId ? `bloom.notifications.read.${userId}` : 'bloom.notifications.read';

const getNotificationReadState = (userId) => {
  if (!userId || typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(getNotificationStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (error) {
    console.error('Failed to load notification state:', error);
    return {};
  }
};

const setNotificationReadState = (userId, state) => {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getNotificationStorageKey(userId), JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save notification state:', error);
  }
};

const getNotificationTimestamp = (booking) => {
  const status = normalizeStatus(booking?.status);
  if (isCancelledStatus(status)) {
    const cancelledAt = parseDateValue(booking?.cancelledAt);
    if (cancelledAt) return cancelledAt;
  }

  const createdAt = parseDateValue(booking?.timestamp);
  if (createdAt) return createdAt;

  return parseDateValue(booking?.date || booking?.seminarDate);
};

const formatRelativeTime = (date) => {
  if (!date) return '';
  const diffMs = Date.now() - date.getTime();

  if (diffMs < 0) {
    const days = Math.ceil(Math.abs(diffMs) / (1000 * 60 * 60 * 24));
    if (days < 7) return `In ${days} day${days === 1 ? '' : 's'}`;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  const seconds = Math.round(diffMs / 1000);
  if (seconds < 60) return 'Just now';

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const getNotificationIcon = (status) => {
  if (isCancelledStatus(status)) return '❌';
  if (status.includes('approved') || status.includes('accepted')) return '✅';
  if (status.includes('awaiting') || status.includes('payment')) return '⚠️';
  if (!status || status.includes('pending')) return '📅';
  return '📅';
};

const buildNotificationMessage = (booking) => {
  const title = getBookingTitle(booking);
  const status = normalizeStatus(booking?.status);
  const statusLabel = formatStatusLabel(status);
  const sentenceLabel = sentenceCase(statusLabel);

  if (!status || status.includes('pending')) {
    return { prefix: 'We received your booking request for ', title, suffix: '.' };
  }

  if (isCancelledStatus(status)) {
    return { prefix: 'Your booking for ', title, suffix: ` was ${sentenceLabel}.` };
  }

  if (status.includes('approved') || status.includes('accepted')) {
    return { prefix: 'Good news! Your booking for ', title, suffix: ` is ${sentenceLabel}.` };
  }

  if (status.includes('awaiting') || status.includes('payment')) {
    return { prefix: 'Payment update for ', title, suffix: `: ${statusLabel}.` };
  }

  return { prefix: 'Update for ', title, suffix: `: ${statusLabel}.` };
};

const buildNotificationItem = (notification) => {
  const item = document.createElement('div');
  item.className = 'notification-item';
  if (notification.unread) item.classList.add('unread');
  item.dataset.notificationId = notification.id;

  const icon = document.createElement('div');
  icon.className = 'notification-icon';
  icon.textContent = notification.icon || '📅';

  const content = document.createElement('div');
  content.className = 'notification-content';

  const text = document.createElement('p');
  text.className = 'notification-text';

  if (notification.message) {
    text.append(document.createTextNode(notification.message.prefix || ''));
    if (notification.message.title) {
      const strong = document.createElement('strong');
      strong.textContent = notification.message.title;
      text.appendChild(strong);
    }
    text.append(document.createTextNode(notification.message.suffix || ''));
  } else {
    text.textContent = 'You have a new update.';
  }

  const time = document.createElement('span');
  time.className = 'notification-time';
  time.textContent = notification.timeLabel || '';

  content.append(text, time);
  item.append(icon, content);

  return item;
};

const buildNotifications = (bookings = []) =>
  bookings
    .filter((booking) => booking && booking.id)
    .map((booking) => {
      const status = normalizeStatus(booking?.status);
      const statusKey = status || 'pending';
      const paymentKey = normalizeStatus(booking?.paymentStatus);
      const id = `${booking.id}:${statusKey}${paymentKey ? `:${paymentKey}` : ''}`;
      const timestamp = getNotificationTimestamp(booking);
      return {
        id,
        status,
        icon: getNotificationIcon(status),
        timestamp,
        timeLabel: formatRelativeTime(timestamp),
        message: buildNotificationMessage(booking)
      };
    })
    .sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0))
    .slice(0, 20);

const clearNotifications = () => {
  currentNotifications = [];
  if (notificationList) notificationList.innerHTML = '';
  if (notificationEmpty) notificationEmpty.hidden = true;
  if (notifBadge) notifBadge.hidden = true;
  if (markAllReadBtn) markAllReadBtn.disabled = true;
};

const renderNotifications = (bookings = []) => {
  if (!notificationList) return;

  const notifications = buildNotifications(bookings);
  currentNotifications = notifications;

  notificationList.innerHTML = '';

  if (!notifications.length) {
    if (notificationEmpty) notificationEmpty.hidden = false;
    if (notifBadge) notifBadge.hidden = true;
    if (markAllReadBtn) markAllReadBtn.disabled = true;
    return;
  }

  if (notificationEmpty) notificationEmpty.hidden = true;

  const readState = getNotificationReadState(currentUserId);
  let unreadCount = 0;

  notifications.forEach((notification) => {
    const unread = !readState[notification.id];
    if (unread) unreadCount += 1;
    notificationList.appendChild(buildNotificationItem({ ...notification, unread }));
  });

  if (notifBadge) {
    if (unreadCount > 0) {
      notifBadge.hidden = false;
      notifBadge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    } else {
      notifBadge.hidden = true;
    }
  }

  if (markAllReadBtn) markAllReadBtn.disabled = unreadCount === 0;
};

const markNotificationRead = (notificationId) => {
  if (!currentUserId || !notificationId) return;
  const state = getNotificationReadState(currentUserId);
  if (state[notificationId]) return;
  state[notificationId] = true;
  setNotificationReadState(currentUserId, state);
  renderNotifications(latestBookings);
};

const markAllNotificationsRead = () => {
  if (!currentUserId || !currentNotifications.length) return;
  const state = getNotificationReadState(currentUserId);
  currentNotifications.forEach((notification) => {
    state[notification.id] = true;
  });
  setNotificationReadState(currentUserId, state);
  renderNotifications(latestBookings);
};

const updateBookingCounts = (ongoingCountValue, pastCountValue) => {
  if (ongoingCount) {
    ongoingCount.textContent =
      ongoingCountValue > 0
        ? `${ongoingCountValue} booking${ongoingCountValue > 1 ? 's' : ''}`
        : '';
  }
  if (pastCount) {
    pastCount.textContent =
      pastCountValue > 0
        ? `${pastCountValue} booking${pastCountValue > 1 ? 's' : ''}`
        : '';
  }
};

const buildBookingRow = (booking) => {
  const row = document.createElement('div');
  row.className = 'booking-row';
  row.dataset.bookingId = booking.id;

  const left = document.createElement('div');
  left.className = 'booking-left';

  const title = document.createElement('p');
  title.className = 'booking-title';
  title.textContent = getBookingTitle(booking);

  const date = document.createElement('span');
  date.className = 'booking-date';
  date.textContent = getBookingDateTime(booking);

  left.appendChild(title);
  left.appendChild(date);

  const right = document.createElement('div');
  right.className = 'booking-right';

  const status = getStatusPresentation(booking);
  const statusChip = document.createElement('span');
  statusChip.className = `status-chip ${status.className}`;
  statusChip.textContent = status.label;

  const actions = document.createElement('div');
  actions.className = 'booking-actions';

  const viewBtn = document.createElement('button');
  viewBtn.className = 'btn ghost';
  viewBtn.type = 'button';
  viewBtn.textContent = 'View';
  viewBtn.dataset.action = 'view';
  viewBtn.dataset.id = booking.id;
  actions.appendChild(viewBtn);

  if (canCancelBooking(booking)) {
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn danger cancel-booking';
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.dataset.action = 'cancel';
    cancelBtn.dataset.id = booking.id;
    actions.appendChild(cancelBtn);
  }

  right.appendChild(statusChip);
  right.appendChild(actions);

  row.appendChild(left);
  row.appendChild(right);
  return row;
};

const renderBookings = (bookings) => {
  if (!bookingsOngoing || !bookingsPast) return;

  latestBookings = bookings;

  bookingCache = new Map();
  bookings.forEach((booking) => {
    bookingCache.set(booking.id, booking);
  });

  const ongoing = [];
  const past = [];

  bookings.forEach((booking) => {
    if (isPastBooking(booking)) {
      past.push(booking);
    } else {
      ongoing.push(booking);
    }
  });

  const sortAsc = (a, b) => getSortKey(a) - getSortKey(b);
  const sortDesc = (a, b) => getSortKey(b) - getSortKey(a);

  ongoing.sort(sortAsc);
  past.sort(sortDesc);

  bookingsOngoing.innerHTML = '';
  bookingsPast.innerHTML = '';

  ongoing.forEach((booking) => bookingsOngoing.appendChild(buildBookingRow(booking)));
  past.forEach((booking) => bookingsPast.appendChild(buildBookingRow(booking)));

  setHidden(ongoingGroup, ongoing.length === 0);
  setHidden(pastGroup, past.length === 0);
  updateBookingCounts(ongoing.length, past.length);

  setHidden(bookingsLoading, true);
  setHidden(bookingsEmpty, bookings.length !== 0);

  renderNotifications(bookings);
};

const clearBookingState = () => {
  if (bookingUnsub) {
    bookingUnsub();
    bookingUnsub = null;
  }
  bookingCache = new Map();
  latestBookings = [];
  if (bookingsOngoing) bookingsOngoing.innerHTML = '';
  if (bookingsPast) bookingsPast.innerHTML = '';
  setHidden(ongoingGroup, true);
  setHidden(pastGroup, true);
  updateBookingCounts(0, 0);
  setHidden(bookingsLoading, true);
  setHidden(bookingsEmpty, true);
  clearNotifications();
};

const startBookingListener = (user) => {
  if (!bookingsOngoing || !bookingsPast) return;

  clearBookingState();
  setHidden(bookingsLoading, false);
  setHidden(bookingsEmpty, true);

  const bookingsRef = collection(db, 'bookings');
  const bookingsQuery = query(bookingsRef, where('userId', '==', user.uid));

  bookingUnsub = onSnapshot(
    bookingsQuery,
    (snapshot) => {
      const records = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      renderBookings(records);
    },
    (error) => {
      console.error('Failed to load bookings:', error);
      setHidden(bookingsLoading, true);
      setHidden(bookingsEmpty, false);
    }
  );
};

const openBookingDetails = (bookingId) => {
  const booking = bookingCache.get(bookingId);
  if (!booking) return;

  activeBookingId = bookingId;

  if (modalTitle) modalTitle.textContent = getBookingTitle(booking);
  if (modalDate) modalDate.textContent = getBookingDateTime(booking);
  if (modalLocation) modalLocation.textContent = getLocationSummary(booking);
  if (modalDescription) modalDescription.textContent = getBookingDescription(booking);

  if (openCancelModal) openCancelModal.hidden = !canCancelBooking(booking);

  detailsModal?.classList.add('active');
};
// ===============================
// LOAD USER PROFILE DATA
// ===============================
const loadUserProfile = async (user) => {
  const userRef = doc(db, "users", user.uid);

  try {
    const docSnap = await getDoc(userRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      const displayName = data.displayName || `${data.firstName || ''} ${data.lastName || ''}`.trim();
      const email = data.email || user.email || '';

      setProfileDisplay({
        displayName: displayName || user.displayName || '',
        email,
        contact: data.contact || ''
      });
      return;
    }
  } catch (error) {
    console.error('Failed to load user profile:', error);
  }

  const email = user.email || '';
  setProfileDisplay({
    displayName: user.displayName || '',
    email,
    contact: ''
  });
};

onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUserId = user.uid;
    loadUserProfile(user);
    startBookingListener(user);
  } else {
    currentUserId = null;
    clearBookingState();
    window.location.href = 'Login_Register.html';
  }
});

// ===============================
// SAVE PROFILE TO FIRESTORE
// ===============================
const persistProfile = async (user) => {
  const userRef = doc(db, "users", user.uid);
  const displayName = nameInput ? nameInput.value.trim() : '';
  const contact = contactInput ? contactInput.value.trim() : '';

  try {
    await updateDoc(userRef, { displayName, contact });
  } catch (error) {
    try {
      await setDoc(userRef, { displayName, contact, email: user.email || '' }, { merge: true });
    } catch (innerError) {
      console.error('Profile update failed:', innerError);
      alert('Unable to save profile. Please try again.');
      return false;
    }
  }

  setText(nameText, displayName);
  setText(contactText, contact);

  const headerName = displayName || user.email || 'Profile';
  setText(profileDisplayName, headerName);
  if (navbarName) navbarName.textContent = NAVBAR_LABEL;

  return true;
};

if (saveBtn) {
  saveBtn.addEventListener('click', async () => {
    if (saveBtn.disabled) return;
    const user = auth.currentUser;
    if (!user) return;

    const saved = await persistProfile(user);
    if (saved) {
      exitEditMode();
      alert('Profile updated successfully!');
    }
  });
}

// ===============================
// SIGN OUT
// ===============================
document.querySelectorAll('.btn.danger.full').forEach(btn => {
  btn.addEventListener('click', () => {
    signOut(auth).then(() => {
      localStorage.removeItem('loggedInUserId');
      window.location.href = 'Login_Register.html';
    });
  });
});

// ===============================
// SECTION SWITCHING
// ===============================
if (navButtons.length && sections.length) {
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      navButtons.forEach(b => b.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));

      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.section);
      if (target) target.classList.add('active');
    });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  const hash = window.location.hash.replace('#', '');
  if (!hash) return;

  const targetBtn = document.querySelector(
    `.profile-nav button[data-section="${hash}"]`
  );
  const targetSection = document.getElementById(hash);

  if (targetBtn && targetSection) {
    navButtons.forEach(b => b.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    targetBtn.classList.add('active');
    targetSection.classList.add('active');
  }
});

// ===============================
// DETAILS + BOOKINGS ACTIONS
// ===============================
if (bookingsSection) {
  bookingsSection.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const bookingId = button.dataset.id;
    if (!bookingId) return;

    if (button.dataset.action === 'view') {
      openBookingDetails(bookingId);
      return;
    }

    if (button.dataset.action === 'cancel') {
      activeBookingId = bookingId;
      cancelModal?.classList.add('active');
    }
  });
}

const resetCancelForm = () => {
  document
    .querySelectorAll('input[name="cancelReason"]')
    .forEach((radio) => {
      radio.checked = false;
    });
  const cancelMessage = document.querySelector('.cancel-message');
  if (cancelMessage) cancelMessage.value = '';
};

const closeDetails = () => {
  detailsModal?.classList.remove('active');
  if (!cancelModal?.classList.contains('active')) {
    activeBookingId = null;
  }
};

const closeCancel = () => {
  cancelModal?.classList.remove('active');
  resetCancelForm();
  activeBookingId = null;
};

if (closeDetailsModal) {
  closeDetailsModal.addEventListener('click', closeDetails);
}

if (detailsModal) {
  detailsModal.addEventListener('click', (event) => {
    if (event.target === detailsModal) {
      closeDetails();
    }
  });
}

if (openCancelModal) {
  openCancelModal.addEventListener('click', () => {
    if (!activeBookingId) return;
    detailsModal?.classList.remove('active');
    cancelModal?.classList.add('active');
  });
}

if (closeCancelModal) {
  closeCancelModal.addEventListener('click', closeCancel);
}

if (backBtn) {
  backBtn.addEventListener('click', closeCancel);
}

if (cancelModal) {
  cancelModal.addEventListener('click', (event) => {
    if (event.target === cancelModal) {
      closeCancel();
    }
  });
}

// ===============================
// CONFIRM CANCEL
// ===============================
if (confirmCancel) {
  confirmCancel.addEventListener('click', async () => {
    const selectedReason = document.querySelector(
      'input[name="cancelReason"]:checked'
    );

    if (!selectedReason) {
      alert('Please select a reason before cancelling.');
      return;
    }

    if (!activeBookingId) {
      alert('Please select a booking to cancel.');
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      alert('Please log in again.');
      window.location.href = 'Login_Register.html';
      return;
    }

    const cancelMessage = document.querySelector('.cancel-message');
    const messageValue = cancelMessage ? cancelMessage.value.trim() : '';

    confirmCancel.disabled = true;
    try {
      await updateDoc(doc(db, 'bookings', activeBookingId), {
        status: 'cancelled',
        cancelReason: selectedReason.value,
        cancelMessage: messageValue,
        cancelledAt: serverTimestamp(),
        cancelledBy: user.uid
      });
      closeCancel();
      detailsModal?.classList.remove('active');
      alert('Your booking has been cancelled.');
    } catch (error) {
      console.error('Failed to cancel booking:', error);
      alert('Unable to cancel booking. Please try again.');
    } finally {
      confirmCancel.disabled = false;
    }
  });
}

// ===============================
// EDIT PROFILE
// ===============================
if (editBtn) {
  editBtn.addEventListener('click', () => {
    if (!profileCard || !nameText || !contactText || !nameInput || !contactInput) return;

    originalName = nameText.textContent;
    originalContact = contactText.textContent;

    profileCard.classList.add('editing');

    nameText.hidden = true;
    contactText.hidden = true;
    nameInput.hidden = false;
    contactInput.hidden = false;

    nameInput.value = originalName;
    contactInput.value = originalContact;

    if (actions) actions.hidden = false;

    editBtn.disabled = true;
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.remove('active');
    }
    if (cancelBtn) cancelBtn.disabled = false;
  });
}

const checkForChanges = () => {
  if (!nameInput || !contactInput || !saveBtn) return;

  const hasChanges =
    nameInput.value !== originalName ||
    contactInput.value !== originalContact;

  if (hasChanges) {
    saveBtn.disabled = false;
    saveBtn.classList.add('active');
  } else {
    saveBtn.disabled = true;
    saveBtn.classList.remove('active');
  }
};

nameInput?.addEventListener('input', checkForChanges);
contactInput?.addEventListener('input', checkForChanges);

if (cancelBtn) {
  cancelBtn.addEventListener('click', () => {
    if (nameInput) nameInput.value = originalName;
    if (contactInput) contactInput.value = originalContact;
    exitEditMode();
  });
}

function exitEditMode() {
  if (profileCard) profileCard.classList.remove('editing');

  if (nameText) nameText.hidden = false;
  if (contactText) contactText.hidden = false;
  if (nameInput) nameInput.hidden = true;
  if (contactInput) contactInput.hidden = true;

  if (actions) actions.hidden = true;
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.classList.remove('active');
  }
  if (cancelBtn) cancelBtn.disabled = true;
  if (editBtn) editBtn.disabled = false;
}

// ===============================
// NOTIFICATIONS SECTION
// ===============================
if (markAllReadBtn) {
  markAllReadBtn.addEventListener('click', () => {
    markAllNotificationsRead();
  });
}

if (notificationList) {
  notificationList.addEventListener('click', (event) => {
    const item = event.target.closest('.notification-item');
    if (!item) return;
    markNotificationRead(item.dataset.notificationId);
  });
}

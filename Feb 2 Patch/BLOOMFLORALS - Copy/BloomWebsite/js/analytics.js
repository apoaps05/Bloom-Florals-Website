/* =====================================================
   ANALYTICS DASHBOARD
   Admin / Organizer
   ===================================================== */

/* ===============================
   KPI DATA (Mock)
   =============================== */
const kpiData = {
  totalBookings: 1248,
  upcomingEvents: 12,
  pendingRequests: 5,
};

/* ===============================
   BOOKING TREND DATA (Mock)
   =============================== */
const bookingTrendData = {
  2026: {
    1: 120,
    2: 180,
    3: 150,
    4: 210,
    5: 260,
    6: 320,
  },
  2025: {
    1: 90,
    2: 140,
    3: 200,
    4: 170,
    5: 220,
    6: 280,
  },
};

/* ===============================
   KPI INITIALIZATION
   =============================== */
function initKPI() {
  document.getElementById("stat-total").textContent =
    kpiData.totalBookings.toLocaleString();
  document.getElementById("stat-upcoming").textContent =
    kpiData.upcomingEvents;
  document.getElementById("stat-pending").textContent =
    kpiData.pendingRequests;
}

/* ===============================
   CHART SETUP
   =============================== */
const ctx = document
  .getElementById("bookingTrendChart")
  .getContext("2d");

let bookingChart = null;

function renderChart(labels, data) {
  if (bookingChart) bookingChart.destroy();

  bookingChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Bookings",
          data,
          borderColor: "#2563eb",
          backgroundColor: "rgba(37, 99, 235, 0.15)",
          fill: true,
          tension: 0.4,
          pointRadius: 5,
          pointBackgroundColor: "#2563eb",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
        },
      },
    },
  });
}

/* ===============================
   FILTER HANDLING
   =============================== */
const monthFilter = document.getElementById("monthFilter");
const yearFilter = document.getElementById("yearFilter");





function updateTrendChart() {
  const year = yearFilter.value;
  const month = monthFilter.value;
  const yearData = bookingTrendData[year];

  if (!yearData) return;

  if (month !== "all" && !yearData[month]) {
    monthFilter.value = "all";
  }

  if (monthFilter.value === "all") {
    const labels = Object.keys(yearData).map(m =>
      new Date(year, m - 1).toLocaleString("default", { month: "short" })
    );
    renderChart(labels, Object.values(yearData));
    return;
  }

  const label = [
    new Date(year, month - 1).toLocaleString("default", { month: "long" })
  ];
  renderChart(label, [yearData[month]]);
}


/* ===============================
   EVENT LISTENERS
   =============================== */
monthFilter.addEventListener("change", updateTrendChart);
yearFilter.addEventListener("change", updateTrendChart);




/* ===============================
   INITIAL LOAD
   =============================== */
document.addEventListener("DOMContentLoaded", () => {
  initKPI();
  setDefaultDateFilters();
  updateTrendChart();
});

function setDefaultDateFilters() {
  const today = new Date();
  const currentMonth = today.getMonth() + 1; // 1–12
  const currentYear = today.getFullYear();

  // Set year if exists
  if ([...yearFilter.options].some(o => o.value == currentYear)) {
    yearFilter.value = currentYear;
  }

  // Set month
  monthFilter.value = currentMonth;
}












// ===============================
// BOOKING STATUS BREAKDOWN DATA
// ===============================
function getBookingStatusCounts(filteredBookings) {
  return filteredBookings.reduce(
    (acc, booking) => {
      if (acc[booking.status] !== undefined) {
        acc[booking.status]++;
      }
      return acc;
    },
    {
      pending: 0,
      upcoming: 0,
      completed: 0,
      cancelled: 0,
    }
  );
}


// ===============================
// BOOKING STATUS DOUGHNUT CHART
// ===============================
let bookingStatusChart = null;

function renderBookingStatusChart(statusCounts) {
  const ctx = document
    .getElementById("bookingStatusChart")
    .getContext("2d");

  // Prevent duplicate charts
  if (bookingStatusChart) {
    bookingStatusChart.destroy();
  }

  bookingStatusChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Pending", "Upcoming", "Completed", "Cancelled"],
      datasets: [
        {
          data: [
            statusCounts.pending,
            statusCounts.upcoming,
            statusCounts.completed,
            statusCounts.cancelled,
          ],
          backgroundColor: [
            "#facc15", // Pending (yellow)
            "#3b82f6", // Upcoming (blue)
            "#22c55e", // Completed (green)
            "#ef4444", // Cancelled (red)
          ],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      cutout: "70%",
      plugins: {
        legend: {
          position: "bottom",
        },
      },
    },
  });
}


// ===============================
// UPDATE STATUS ANALYTICS
// (Hook into existing filters)
// ===============================
function updateStatusAnalytics(filteredBookings) {
  const statusCounts = getBookingStatusCounts(filteredBookings);
  renderBookingStatusChart(statusCounts);
}



// ===============================
// TOP EVENTS PERFORMANCE DATA
// ===============================
function getTopEvents(filteredBookings) {
  const eventMap = {};

  filteredBookings.forEach(b => {
    if (!eventMap[b.event]) {
      eventMap[b.event] = {
        name: b.event,
        bookings: 0,
        status: b.status,
      };
    }
    eventMap[b.event].bookings++;
  });

  // Convert to array & sort descending
  return Object.values(eventMap)
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 5); // Top 5 events
}

// ===============================
// RENDER TOP EVENTS TABLE
// ===============================
function renderTopEventsTable(events) {
  const tbody = document.getElementById("topEventsTable");
  tbody.innerHTML = "";

  if (!events.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3">No data available</td>
      </tr>
    `;
    return;
  }

  events.forEach(event => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${event.name}</td>
      <td>${event.bookings}</td>
      <td>
        <span class="status-chip ${event.status}">
          ${event.status}
        </span>
      </td>
    `;

    tbody.appendChild(row);
  });
}

// ===============================
// UPDATE EVENT PERFORMANCE
// ===============================
function updateTopEventsAnalytics(filteredBookings) {
  const topEvents = getTopEvents(filteredBookings);
  renderTopEventsTable(topEvents);
}

"use client";

import React, { useState, useMemo } from "react";
import { RevenueSummary, Appointment } from "../types";
import { IconWallet, IconCalendar, IconClock, IconCross } from "../AdminIcons";

/* Small local icons so this file does not depend on extra exports from AdminIcons. */
function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function FilterIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );
}

function OverviewIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}

function PaymentsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

const TODAY_ISO = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

type TimeFilter = "all" | "today" | "month" | "year";
type SortValue = "newest" | "oldest" | "amount-high" | "amount-low" | "name";

interface AdminPaymentsTabProps {
  revenueSummary: RevenueSummary;
  appointments: Appointment[];
}

export default function AdminPaymentsTab({
  revenueSummary,
  appointments,
}: AdminPaymentsTabProps) {
  const currentYear = TODAY_ISO.slice(0, 4);

  const [searchQuery, setSearchQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [sortBy, setSortBy] = useState<SortValue>("newest");

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    methodFilter !== "all" ||
    statusFilter !== "all" ||
    timeFilter !== "all" ||
    sortBy !== "newest";

  const handleResetFilters = () => {
    setSearchQuery("");
    setMethodFilter("all");
    setStatusFilter("all");
    setTimeFilter("all");
    setSortBy("newest");
  };

  const filteredAppointments = useMemo(() => {
    let result = [...appointments];
    const q = searchQuery.trim().toLowerCase();

    // 1. Search query
    if (q) {
      result = result.filter(
        (appt) =>
          appt.patientName.toLowerCase().includes(q) ||
          appt.patientPhone.includes(q) ||
          appt.id.toLowerCase().includes(q) ||
          appt.date.includes(q) ||
          (appt.paymentMethod ? appt.paymentMethod.toLowerCase().includes(q) : false)
      );
    }

    // 2. Payment method
    if (methodFilter !== "all") {
      result = result.filter(
        (appt) => (appt.paymentMethod || "UPI").toLowerCase() === methodFilter.toLowerCase()
      );
    }

    // 3. Payment status
    if (statusFilter !== "all") {
      result = result.filter(
        (appt) => (appt.paymentStatus || "paid").toLowerCase() === statusFilter.toLowerCase()
      );
    }

    // 4. Timeframe
    if (timeFilter !== "all") {
      const monthPrefix = TODAY_ISO.slice(0, 7); // YYYY-MM
      result = result.filter((appt) => {
        if (timeFilter === "today") return appt.date === TODAY_ISO;
        if (timeFilter === "month") return appt.date.startsWith(monthPrefix);
        return appt.date.startsWith(currentYear);
      });
    }

    // 5. Sorting
    result.sort((a, b) => {
      const dtA = `${a.date}T${a.time}`;
      const dtB = `${b.date}T${b.time}`;
      const amtA = a.fee || 0;
      const amtB = b.fee || 0;

      switch (sortBy) {
        case "newest":
          return dtB.localeCompare(dtA);
        case "oldest":
          return dtA.localeCompare(dtB);
        case "amount-high":
          return amtB - amtA;
        case "amount-low":
          return amtA - amtB;
        case "name":
          return a.patientName.localeCompare(b.patientName);
        default:
          return 0;
      }
    });

    return result;
  }, [appointments, searchQuery, methodFilter, statusFilter, timeFilter, sortBy, currentYear]);

  // Aggregate for filtered records
  const filteredTotal = useMemo(() => {
    return filteredAppointments
      .filter((a) => a.paymentStatus === "paid" && a.status !== "cancelled")
      .reduce((sum, a) => sum + (a.fee || 0), 0);
  }, [filteredAppointments]);

  return (
    <div className="tab-pane-fade">
      {/* 4 Financial KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconWallet size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Today&apos;s Collection</span>
            <strong className="kpi-value">
              ₹{revenueSummary.todayRevenue.toLocaleString("en-IN")}
            </strong>
            <span className="kpi-meta">Cleared receipts today</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconCalendar size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">This Month&apos;s Collection</span>
            <strong className="kpi-value">
              ₹{revenueSummary.thisMonthRevenue.toLocaleString("en-IN")}
            </strong>
            <span className="kpi-meta">Current month total</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box">
            <OverviewIcon size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Annual Revenue</span>
            <strong className="kpi-value">
              ₹{revenueSummary.totalRevenue.toLocaleString("en-IN")}
            </strong>
            <span className="kpi-meta">Year {currentYear}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-box">
            <IconClock size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Pending Receivables</span>
            <strong className="kpi-value">
              ₹{revenueSummary.pendingReceivables.toLocaleString("en-IN")}
            </strong>
            <span className="kpi-meta">Awaiting payment settlement</span>
          </div>
        </div>
      </div>

      {/* Search and Filters Toolbar Card */}
      <div className="directory-toolbar-card">
        <div className="directory-toolbar-grid payments-toolbar-grid">
          {/* 1. Live Search Input */}
          <div className="search-input-wrap">
            <span className="search-icon-box" aria-hidden="true">
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              className="directory-search-input"
              placeholder="Search by patient, phone, transaction ID, or date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn-clear-search"
                onClick={() => setSearchQuery("")}
                title="Clear search query"
              >
                <IconCross />
              </button>
            )}
          </div>

          {/* 2. Payment Method Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <PaymentsIcon size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
            >
              <option value="all">All Methods</option>
              <option value="Cash">Cash (In-Clinic)</option>
              <option value="Razorpay">Razorpay (Online)</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>
          </div>

          {/* 3. Payment Status Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <FilterIcon size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid / Cleared</option>
              <option value="pending">Pending Settlement</option>
            </select>
          </div>

          {/* 4. Timeframe Filter */}
          <div className="filter-select-wrap">
            <span className="filter-icon-box" aria-hidden="true">
              <IconCalendar size={14} />
            </span>
            <select
              className="directory-filter-select"
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
            </select>
          </div>

          {/* 5. Sort Dropdown */}
          <div className="filter-select-wrap">
            <select
              className="directory-filter-select sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortValue)}
            >
              <option value="newest">Sort: Date (Newest First)</option>
              <option value="oldest">Sort: Date (Oldest First)</option>
              <option value="amount-high">Sort: Amount (High to Low)</option>
              <option value="amount-low">Sort: Amount (Low to High)</option>
              <option value="name">Sort: Patient Name (A to Z)</option>
            </select>
          </div>
        </div>

        {/* Results row at bottom of card */}
        <div className="directory-results-row">
          <span>
            Showing <strong>{filteredAppointments.length}</strong> of{" "}
            <strong>{appointments.length}</strong> transactions &bull; Cleared Total:{" "}
            <strong style={{ color: "#047857" }}>₹{filteredTotal.toLocaleString("en-IN")}</strong>
          </span>
          {hasActiveFilters && (
            <button type="button" className="btn-reset-filters" onClick={handleResetFilters}>
              <IconCross />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Payments History Table */}
      <div className="admin-table-card">
        <div className="card-table-title-bar">
          <h3>Payment Transactions &amp; Receipts Log</h3>
          <span className="text-muted">
            Transactions reflect recorded appointment payments.
          </span>
        </div>

        {appointments.length === 0 ? (
          <div className="admin-empty-state">
            <div className="admin-empty-icon">
              <PaymentsIcon size={28} />
            </div>
            <h4>No Payment Transactions Available</h4>
            <p>Completed consultation payments will be logged here automatically.</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="admin-empty-state">
            <div className="admin-empty-icon">
              <PaymentsIcon size={28} />
            </div>
            <h4>No Matching Transactions Found</h4>
            <p>No transactions match your current search or filter criteria.</p>
            <button type="button" className="btn-empty-reset" onClick={handleResetFilters}>
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Patient Name</th>
                  <th>Appointment Date</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Payment Status</th>
                  <th>Paid At</th>
                </tr>
              </thead>
              <tbody>
                {filteredAppointments.map((appt) => (
                  <tr key={appt.id}>
                    <td>
                      <code>{`PAY-${appt.id.slice(0, 8).toUpperCase()}`}</code>
                    </td>
                    <td>
                      <strong>{appt.patientName}</strong>
                      <span className="cell-sub">{appt.patientPhone}</span>
                    </td>
                    <td>
                      {appt.date} ({appt.time})
                    </td>
                    <td>
                      <strong>₹{appt.fee || 0}</strong>
                    </td>
                    <td>
                      <span className="method-pill">{appt.paymentMethod || "UPI"}</span>
                    </td>
                    <td>
                      <span className={`payment-pill pill-${appt.paymentStatus || "paid"}`}>
                        {appt.paymentStatus || "paid"}
                      </span>
                    </td>
                    <td>
                      <span className="cell-sub">
                        {appt.paymentStatus === "paid" ? appt.date : "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
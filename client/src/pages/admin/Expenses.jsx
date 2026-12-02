
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../services/api";

const CATEGORIES = [
  "TRANSPORT",
  "RENT",
  "UTILITIES",
  "PACKAGING",
  "SALARIES",
  "MARKETING",
  "MAINTENANCE",
  "OTHER",
];

const formatKES = (amount) =>
  `KES ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const initialForm = {
  title: "",
  category: "TRANSPORT",
  description: "",
  amount: "",
  incurredAt: today(),
};

function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadExpenses = useCallback(async () => {
    setError("");

    try {
      const params = {};

      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await api.get("/api/expenses", { params });

      const data = response.data;
      setExpenses(
        Array.isArray(data) ? data : data.expenses || []
      );
    } catch (err) {
      console.error("Load expenses error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load expenses."
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const filteredExpenses = useMemo(() => {
    const term = search.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesSearch =
        !term ||
        String(expense.title || "")
          .toLowerCase()
          .includes(term) ||
        String(expense.description || "")
          .toLowerCase()
          .includes(term) ||
        String(expense.category || "")
          .toLowerCase()
          .includes(term);

      const matchesCategory =
        categoryFilter === "ALL" ||
        expense.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [expenses, search, categoryFilter]);

  const totalExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const averageExpense = filteredExpenses.length
    ? totalExpenses / filteredExpenses.length
    : 0;

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.title.trim()) {
      setError("Enter an expense title.");
      return;
    }

    if (!form.amount || Number(form.amount) <= 0) {
      setError("Enter a valid expense amount.");
      return;
    }

    if (!form.incurredAt) {
      setError("Select the date the expense occurred.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      amount: Number(form.amount),
      incurredAt: new Date(
        `${form.incurredAt}T12:00:00`
      ).toISOString(),
    };

    try {
      setSaving(true);

      if (editingId) {
        await api.patch(
          `/api/expenses/${editingId}`,
          payload
        );

        setSuccess("Expense updated successfully.");
      } else {
        await api.post("/api/expenses", payload);
        setSuccess("Expense recorded successfully.");
      }

      resetForm();
      await loadExpenses();
    } catch (err) {
      console.error("Save expense error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to save the expense."
      );
    } finally {
      setSaving(false);
    }
  };

  const editExpense = (expense) => {
    setForm({
      title: expense.title || "",
      category: expense.category || "OTHER",
      description: expense.description || "",
      amount: String(expense.amount || ""),
      incurredAt: expense.incurredAt
        ? new Date(expense.incurredAt)
            .toLocaleDateString("en-CA")
        : today(),
    });

    setEditingId(expense.id);
    setShowForm(true);
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteExpense = async (expense) => {
    const confirmed = window.confirm(
      `Delete "${expense.title}"? This will remove the expense record.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/api/expenses/${expense.id}`);

      setSuccess("Expense deleted successfully.");
      await loadExpenses();
    } catch (err) {
      console.error("Delete expense error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to delete this expense."
      );
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("ALL");
    setStartDate("");
    setEndDate("");
  };

  const categoryLabel = (category) =>
    String(category || "OTHER")
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <div className="admin-page-content expenses-page">
      <div className="admin-page-heading">
        <div>
          <h1>Expenses</h1>
          <p>
            Track business spending and manage your operating
            costs.
          </p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={() => {
            setError("");
            setSuccess("");
            setForm(initialForm);
            setEditingId(null);
            setShowForm((current) => !current);
          }}
        >
          {showForm ? "Close Form" : "+ Record Expense"}
        </button>
      </div>

      {error && (
        <div className="admin-error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-success-message">
          {success}
        </div>
      )}

      {showForm && (
        <section className="expense-form-card">
          <div className="expense-section-heading">
            <div>
              <h2>
                {editingId ? "Edit Expense" : "New Expense"}
              </h2>
              <p>
                Enter the details of the business expenditure.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="expense-form-grid">
              <div className="expense-field">
                <label htmlFor="expense-title">
                  Expense Title *
                </label>
                <input
                  id="expense-title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g. Daily Transport"
                  required
                />
              </div>

              <div className="expense-field">
                <label htmlFor="expense-category">
                  Category *
                </label>
                <select
                  id="expense-category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  required
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="expense-field">
                <label htmlFor="expense-amount">
                  Amount (KES) *
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  name="amount"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={handleChange}
                  placeholder="Enter amount"
                  required
                />
              </div>

              <div className="expense-field">
                <label htmlFor="expense-date">
                  Date incurred *
                </label>
                <input
                  id="expense-date"
                  type="date"
                  name="incurredAt"
                  value={form.incurredAt}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="expense-field expense-field-full">
                <label htmlFor="expense-description">
                  Description
                </label>
                <textarea
                  id="expense-description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Add additional information..."
                  rows="3"
                />
              </div>
            </div>

            <div className="expense-form-actions">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="admin-primary-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Expense"
                    : "Save Expense"}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="expense-summary-grid">
        <div className="expense-summary-card">
          <span>Total Expenses</span>
          <strong>{formatKES(totalExpenses)}</strong>
          <small>Based on current filters</small>
        </div>

        <div className="expense-summary-card">
          <span>Expense Records</span>
          <strong>{filteredExpenses.length}</strong>
          <small>Matching records</small>
        </div>

        <div className="expense-summary-card">
          <span>Average Expense</span>
          <strong>{formatKES(averageExpense)}</strong>
          <small>Average per record</small>
        </div>
      </div>

      <section className="expenses-list-card">
        <div className="expense-section-heading">
          <div>
            <h2>Expense History</h2>
            <p>Review and manage recorded expenses.</p>
          </div>

          <button
            type="button"
            className="admin-secondary-button"
            onClick={loadExpenses}
          >
            Refresh
          </button>
        </div>

        <div className="expense-filters">
          <input
            type="search"
            placeholder="Search expenses..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />

          <select
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value)
            }
          >
            <option value="ALL">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(event) =>
              setStartDate(event.target.value)
            }
          />

          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(event) =>
              setEndDate(event.target.value)
            }
          />

          <button
            type="button"
            className="admin-secondary-button"
            onClick={clearFilters}
          >
            Clear
          </button>
        </div>

        {loading ? (
          <p className="expense-loading">
            Loading expenses...
          </p>
        ) : filteredExpenses.length === 0 ? (
          <div className="admin-empty-state">
            <h3>No expenses found</h3>
            <p>
              Record a new expense or adjust your filters.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="expenses-table">
              <thead>
                <tr>
                  <th>Expense</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <div className="expense-name-cell">
                        <strong>{expense.title}</strong>
                        <small>
                          {expense.description || "No description"}
                        </small>
                      </div>
                    </td>

                    <td>
                      <span className="expense-category-badge">
                        {categoryLabel(expense.category)}
                      </span>
                    </td>

                    <td>
                      {expense.incurredAt
                        ? new Date(
                            expense.incurredAt
                          ).toLocaleDateString("en-KE")
                        : "—"}
                    </td>

                    <td className="expense-amount-cell">
                      {formatKES(expense.amount)}
                    </td>

                    <td>
                      <div className="expense-actions">
                        <button
                          type="button"
                          onClick={() => editExpense(expense)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="expense-delete-button"
                          onClick={() => deleteExpense(expense)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredExpenses.length > 0 && (
          <div className="expense-table-footer">
            <span>
              Showing {filteredExpenses.length} expense record(s)
            </span>

            <strong>
              Total: {formatKES(totalExpenses)}
            </strong>
          </div>
        )}
      </section>
    </div>
  );
}

export default Expenses;

import { useEffect, useState } from "react";
import {
  Store, Phone, MapPin, Globe, Save, RefreshCw, Mail, CheckCircle2, AlertCircle,
} from "lucide-react";
import API from "../../services/api";
import "./Settings.css";

const INSTAGRAM_URL =
  "https://www.instagram.com/stkng_?lqvp=MWNlaWJjcnJnNjEzag==";

const initialSettings = {
  storeName: "Easy Gikomba",
  description: "Affordable quality thrift fashion.",
  aboutUs: "",
  logoUrl: "",
  supportEmail: "support@easygikomba.com",
  phone: "+254700785908",
  whatsappNumber: "",
  physicalAddress: "Gikomba Market, Nairobi",
  country: "Kenya",
  currency: "KES",
  timezone: "Africa/Nairobi",
  instagramUrl: INSTAGRAM_URL,
};

function Settings() {
  const [settings, setSettings] = useState(initialSettings);
  const [originalSettings, setOriginalSettings] = useState(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("easyGikombaTheme");
    return savedTheme === "dark" ? "dark" : "light";
  });
  const [notice, setNotice] = useState({ type: "", message: "" });

  // Apply theme at document level; App.css will style the application globally.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("easyGikombaTheme", theme);
  }, [theme]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setNotice({ type: "", message: "" });
      const response = await API.get("/api/admin/settings");
      const loadedSettings = {
        ...initialSettings,
        ...(response.data.settings || {}),
        instagramUrl: response.data.settings?.instagramUrl || INSTAGRAM_URL,
      };
      setSettings(loadedSettings);
      setOriginalSettings(loadedSettings);
    } catch (error) {
      console.error("Unable to load settings:", error);
      setNotice({
        type: "error",
        message: error.response?.data?.message ||
          "Unable to load store settings. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSettings((previous) => ({ ...previous, [name]: value }));
  };

  const handleEdit = () => {
    setOriginalSettings(settings);
    setEditing(true);
    setNotice({ type: "", message: "" });
  };

  const handleCancel = () => {
    setSettings(originalSettings);
    setEditing(false);
    setNotice({ type: "", message: "" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      setNotice({ type: "", message: "" });
      const response = await API.put("/api/admin/settings", settings);
      const savedSettings = {
        ...initialSettings,
        ...(response.data.settings || settings),
        instagramUrl: response.data.settings?.instagramUrl ||
          settings.instagramUrl || INSTAGRAM_URL,
      };
      setSettings(savedSettings);
      setOriginalSettings(savedSettings);
      setEditing(false);
      setNotice({
        type: "success",
        message: response.data.message || "Store settings saved successfully.",
      });
    } catch (error) {
      console.error("Unable to save settings:", error);
      setNotice({
        type: "error",
        message: error.response?.data?.message ||
          "Unable to save settings. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const changeTheme = (selectedTheme) => {
    if (selectedTheme === "light" || selectedTheme === "dark") {
      setTheme(selectedTheme);
    }
  };

  if (loading) {
    return (
      <div className="settings-page">
        <div className="settings-loading">
          <RefreshCw className="settings-spinner" size={25} />
          <p>Loading store settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">ADMINISTRATION</span>
          <h1>Store Settings</h1>
          <p>Manage your store profile, appearance and online presence.</p>
        </div>
        <button
          type="button"
          className="settings-refresh-button"
          onClick={loadSettings}
          disabled={saving}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {notice.message && (
        <div className={`settings-notice ${notice.type}`} role="status">
          {notice.type === "success" ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertCircle size={19} />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      {/* STORE PROFILE */}
      <section className="settings-card settings-profile-card">
        <div className="settings-profile-top">
          <div className="settings-profile-brand">
            <div className="settings-profile-logo">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={`${settings.storeName || "Easy Gikomba"} logo`}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <span>EG</span>
              )}
            </div>
            <div>
              <span className="settings-eyebrow">STORE PROFILE</span>
              <h2>{settings.storeName || "Easy Gikomba"}</h2>
              <p>{settings.description || "Affordable quality thrift fashion."}</p>
            </div>
          </div>
          {!editing && (
            <button
              type="button"
              className="settings-edit-button"
              onClick={handleEdit}
            >
              Edit Profile
            </button>
          )}
        </div>

        {!editing ? (
          <div className="settings-profile-view">
            <div className="settings-profile-about">
              <h3>About the Store</h3>
              <p>{settings.aboutUs ||
                "Your store introduction will appear here once you add it."}</p>
            </div>

            <div className="settings-profile-details">
              <div className="settings-profile-detail">
                <MapPin size={19} />
                <div><small>Store Location</small>
                  <strong>{settings.physicalAddress || "Not provided"}</strong>
                </div>
              </div>
              <div className="settings-profile-detail">
                <Mail size={19} />
                <div><small>Support Email</small>
                  <strong>{settings.supportEmail || "Not provided"}</strong>
                </div>
              </div>
              <div className="settings-profile-detail">
                <Phone size={19} />
                <div><small>Phone Number</small>
                  <strong>{settings.phone || "Not provided"}</strong>
                </div>
              </div>
              <div className="settings-profile-detail">
                <Phone size={19} />
                <div><small>WhatsApp Number</small>
                  <strong>{settings.whatsappNumber || "Not provided"}</strong>
                </div>
              </div>
              <div className="settings-profile-detail">
                <Globe size={19} />
                <div><small>Country</small>
                  <strong>{settings.country || "Kenya"}</strong>
                </div>
              </div>
              <div className="settings-profile-detail">
                <Globe size={19} />
                <div><small>Currency and Timezone</small>
                  <strong>{settings.currency || "KES"} ·{" "}
                    {settings.timezone || "Africa/Nairobi"}</strong>
                </div>
              </div>
            </div>

            <div className="settings-profile-social">
              <span>Instagram</span>
              <a
                href={settings.instagramUrl || INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Visit Instagram profile
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="settings-edit-form">
            <div className="settings-section-heading">
              <div className="settings-section-icon"><Store size={20} /></div>
              <div>
                <h2>Edit Store Profile</h2>
                <p>Update the information displayed about your business.</p>
              </div>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label htmlFor="storeName">Store name *</label>
                <input id="storeName" name="storeName"
                  value={settings.storeName} onChange={handleChange}
                  required maxLength={100} />
              </div>
              <div className="settings-field">
                <label htmlFor="description">Short description</label>
                <input id="description" name="description"
                  value={settings.description || ""} onChange={handleChange}
                  maxLength={250} />
              </div>
              <div className="settings-field settings-field-full">
                <label htmlFor="aboutUs">About your store</label>
                <textarea id="aboutUs" name="aboutUs"
                  value={settings.aboutUs || ""} onChange={handleChange}
                  rows={4} maxLength={2000} />
              </div>
              <div className="settings-field">
                <label htmlFor="logoUrl">Store logo URL</label>
                <input id="logoUrl" name="logoUrl" type="url"
                  value={settings.logoUrl || ""} onChange={handleChange}
                  placeholder="https://example.com/logo.png" />
                <small>Image upload integration will be added with Cloudinary.</small>
              </div>
              <div className="settings-field">
                <label htmlFor="supportEmail">Support email</label>
                <input id="supportEmail" name="supportEmail" type="email"
                  value={settings.supportEmail || ""} onChange={handleChange} />
              </div>
              <div className="settings-field">
                <label htmlFor="phone">Phone number</label>
                <input id="phone" name="phone" type="tel"
                  value={settings.phone || ""} onChange={handleChange} />
              </div>
              <div className="settings-field">
                <label htmlFor="whatsappNumber">WhatsApp number</label>
                <input id="whatsappNumber" name="whatsappNumber" type="tel"
                  value={settings.whatsappNumber || ""} onChange={handleChange} />
              </div>
              <div className="settings-field settings-field-full">
                <label htmlFor="physicalAddress">Physical address</label>
                <input id="physicalAddress" name="physicalAddress"
                  value={settings.physicalAddress || ""} onChange={handleChange} />
              </div>
              <div className="settings-field">
                <label htmlFor="country">Country</label>
                <input id="country" name="country"
                  value={settings.country || ""} onChange={handleChange} />
              </div>
              <div className="settings-field">
                <label htmlFor="currency">Currency</label>
                <select id="currency" name="currency"
                  value={settings.currency || "KES"} onChange={handleChange}>
                  <option value="KES">KES - Kenyan Shilling</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                </select>
              </div>
              <div className="settings-field settings-field-full">
                <label htmlFor="timezone">Timezone</label>
                <select id="timezone" name="timezone"
                  value={settings.timezone || "Africa/Nairobi"}
                  onChange={handleChange}>
                  <option value="Africa/Nairobi">Africa/Nairobi (EAT)</option>
                  <option value="Africa/Kampala">Africa/Kampala (EAT)</option>
                  <option value="Africa/Dar_es_Salaam">
                    Africa/Dar es Salaam (EAT)
                  </option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div className="settings-field settings-field-full">
                <label htmlFor="instagramUrl">Instagram profile</label>
                <input id="instagramUrl" name="instagramUrl" type="url"
                  value={settings.instagramUrl || ""} onChange={handleChange}
                  placeholder="Instagram profile URL" />
              </div>
            </div>

            <div className="settings-edit-actions">
              <button type="button" className="settings-cancel-button"
                onClick={handleCancel} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="settings-save-button"
                disabled={saving}>
                {saving ? (
                  <><RefreshCw className="settings-spinner" size={17} /> Saving...</>
                ) : (
                  <><Save size={17} /> Save Profile</>
                )}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* APPEARANCE */}
      <section className="settings-card settings-appearance-card">
        <div className="settings-section-heading">
          <div className="settings-section-icon"><Globe size={20} /></div>
          <div>
            <h2>Appearance</h2>
            <p>Choose the appearance of your Easy Gikomba workspace.</p>
          </div>
        </div>

        <div className="settings-theme-options">
          <button type="button"
            className={`settings-theme-option ${theme === "light" ? "selected" : ""}`}
            onClick={() => changeTheme("light")}
            aria-pressed={theme === "light"}>
            <span className="settings-theme-preview light-preview">
              <span /><span /><span />
            </span>
            <strong>Light Mode</strong>
            <small>Bright and clean appearance</small>
            {theme === "light" &&
              <span className="settings-theme-selected">Selected</span>}
          </button>

          <button type="button"
            className={`settings-theme-option ${theme === "dark" ? "selected" : ""}`}
            onClick={() => changeTheme("dark")}
            aria-pressed={theme === "dark"}>
            <span className="settings-theme-preview dark-preview">
              <span /><span /><span />
            </span>
            <strong>Dark Mode</strong>
            <small>Comfortable low-light appearance</small>
            {theme === "dark" &&
              <span className="settings-theme-selected">Selected</span>}
          </button>
        </div>

        <p className="settings-theme-note">
          Your appearance preference is saved automatically on this browser.
        </p>
      </section>

      {/* SOCIAL MEDIA — Instagram only */}
      <section className="settings-card settings-social-card">
        <div className="settings-section-heading">
          <div className="settings-section-icon"><Globe size={20} /></div>
          <div>
            <h2>Social Media</h2>
            <p>Your official store social media account.</p>
          </div>
        </div>
        <div className="settings-fields">
          <div className="settings-field settings-field-full">
            <label htmlFor="instagramUrlDisplay">Instagram</label>
            <input id="instagramUrlDisplay"
              value={settings.instagramUrl || INSTAGRAM_URL} readOnly />
            <small>
              <a href={settings.instagramUrl || INSTAGRAM_URL}
                target="_blank" rel="noopener noreferrer">
                Open Instagram profile
              </a>
            </small>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Settings;

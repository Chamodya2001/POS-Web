import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Building2,
  CreditCard,
  LockKeyhole,
  LogOut,
  Moon,
  Save,
  ShieldCheck,
  Smartphone,
  Upload,
  UserRound,
} from "lucide-react";
import clsx from "clsx";
import { API } from "../services/appService";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

const SECTIONS = [
  { id: "general", label: "General", icon: Building2 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "devices", label: "Connected Devices", icon: Smartphone },
];

const notificationStorageKey = (user) =>
  `pos_settings:${user?.casior_id || user?.candidate_id || "guest"}`;

const readNotificationPreferences = (user) => {
  try {
    const saved = JSON.parse(localStorage.getItem(notificationStorageKey(user)) || "{}");
    return { showStockAlerts: saved.showStockAlerts !== false };
  } catch {
    return { showStockAlerts: true };
  }
};

const getErrorMessage = (error) =>
  error?.message || error?.data?.message || "Something went wrong. Please try again.";

const Toggle = ({ enabled, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={enabled}
    onClick={() => onChange(!enabled)}
    className={clsx(
      "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/50",
      enabled ? "bg-primary-600" : "bg-slate-300 dark:bg-slate-700",
    )}
  >
    <span
      className={clsx(
        "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
        enabled ? "translate-x-6" : "translate-x-1",
      )}
    />
  </button>
);

const Field = ({ label, ...props }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</span>
    <input
      {...props}
      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
    />
  </label>
);

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const [activeTab, setActiveTab] = useState("general");
  const [profile, setProfile] = useState({
    shop_name: "",
    email: "",
    phone: "",
    address: "",
    image_code: null,
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);
  const [showStockAlerts, setShowStockAlerts] = useState(() =>
    readNotificationPreferences(user).showStockAlerts,
  );
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [securityNotice, setSecurityNotice] = useState(null);
  const fileInputRef = useRef(null);
  const hasOwnerAccount = user?.role === "super_admin" && Boolean(user?.candidate_id);

  useEffect(() => {
    setProfile({
      shop_name: user?.shop_name || "",
      email: user?.email || "",
      phone: Array.isArray(user?.phone_number)
        ? user.phone_number.join(", ")
        : user?.phone_number || "",
      address: user?.address || "",
      image_code: user?.image_code || null,
    });
    setPreviewUrl(
      user?.image_code ? API.getCandidateImageUrl(user.image_code) : null,
    );
    setSelectedImage(null);
    setRemoveImage(false);
    setShowStockAlerts(readNotificationPreferences(user).showStockAlerts);
  }, [user]);

  useEffect(
    () => () => {
      if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const activeSection = useMemo(
    () => SECTIONS.find((section) => section.id === activeTab),
    [activeTab],
  );

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProfileNotice({ type: "error", text: "Choose a JPG, PNG, or WebP image." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileNotice({ type: "error", text: "The image must be 5 MB or smaller." });
      return;
    }
    setSelectedImage(file);
    setPreviewUrl(URL.createObjectURL(file));
    setRemoveImage(false);
    setProfileNotice(null);
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!hasOwnerAccount) {
      setProfileNotice({
        type: "error",
        text: "Only the shop owner can update store details.",
      });
      return;
    }

    const phoneNumbers = profile.phone
      .split(/[,;\n]/)
      .map((phone) => phone.replace(/\D/g, ""))
      .filter(Boolean)
      .map(Number);
    if (!phoneNumbers.length || phoneNumbers.some((phone) => !Number.isSafeInteger(phone))) {
      setProfileNotice({
        type: "error",
        text: "Enter at least one valid phone number. Separate multiple numbers with commas.",
      });
      return;
    }

    setSavingProfile(true);
    setProfileNotice(null);
    let imageUploadError = null;
    try {
      let imageCode = removeImage ? null : profile.image_code;
      if (selectedImage) {
        const formData = new FormData();
        const extension = selectedImage.name.split(".").pop()?.toLowerCase() || "png";
        const uniqueName = `${Date.now()}-${Math.random().toString(16).slice(2)}.${extension}`;
        const uploadFile = new File([selectedImage], uniqueName, { type: selectedImage.type });
        formData.append("image", uploadFile);
        try {
          const uploadResponse = await API.uploadCandidateImage(formData);
          if (!uploadResponse?.success || !uploadResponse.data?.image_code) {
            throw new Error(uploadResponse?.message || "Profile image upload failed.");
          }
          imageCode = uploadResponse.data.image_code;
        } catch (error) {
          imageUploadError = getErrorMessage(error);
        }
      }

      const response = await API.updateCandidate(user.candidate_id, {
        shop_name: profile.shop_name.trim(),
        email: profile.email.trim(),
        phone_number: phoneNumbers,
        address: profile.address.trim(),
        image_code: imageCode,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Could not save store details.");
      }

      const updatedCandidate = response.data || {};
      updateUser({
        ...updatedCandidate,
        name: user.name,
        avatar: imageCode ? API.getCandidateImageUrl(imageCode) : null,
      });
      setProfile((current) => ({ ...current, image_code: imageCode }));
      setSelectedImage(null);
      setRemoveImage(false);
      setProfileNotice(imageUploadError
        ? {
            type: "error",
            text: `Store details saved, but the profile image could not be uploaded: ${imageUploadError}`,
          }
        : { type: "success", text: "Store profile saved." });
    } catch (error) {
      setProfileNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStockAlertToggle = (enabled) => {
    setShowStockAlerts(enabled);
    const preferences = { showStockAlerts: enabled };
    localStorage.setItem(notificationStorageKey(user), JSON.stringify(preferences));
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setSecurityNotice(null);
    if (passwords.next !== passwords.confirm) {
      setSecurityNotice({ type: "error", text: "The new passwords do not match." });
      return;
    }
    if (passwords.next.length < 8 || passwords.next.length > 128) {
      setSecurityNotice({
        type: "error",
        text: "Your new password must be between 8 and 128 characters.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const isCandidateAccount = user?.role === "super_admin" && user?.candidate_id;
      const changePassword = isCandidateAccount
        ? API.changeCandidatePassword
        : API.changeEmployeePassword;
      const accountId = isCandidateAccount ? user.candidate_id : user?.casior_id;
      if (!accountId) {
        throw new Error("Could not identify your account. Please sign in again.");
      }
      const response = await changePassword(accountId, {
        current_password: passwords.current,
        new_password: passwords.next,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Could not update your password.");
      }
      setPasswords({ current: "", next: "", confirm: "" });
      setSecurityNotice({ type: "success", text: "Password updated successfully." });
    } catch (error) {
      setSecurityNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setChangingPassword(false);
    }
  };

  const noticeClass = (notice) =>
    notice?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
      : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300";

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-2 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your store profile, preferences, and account security.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <nav aria-label="Settings sections" className="space-y-1 p-2">
            {SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveTab(section.id)}
                aria-current={activeTab === section.id ? "page" : undefined}
                className={clsx(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  activeTab === section.id
                    ? "bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800",
                )}
              >
                <section.icon className="h-4 w-4" aria-hidden="true" />
                {section.label}
              </button>
            ))}
          </nav>
        </aside>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-7">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {activeSection?.label}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {activeTab === "general" && "Update the store information used by your account."}
              {activeTab === "notifications" && "Choose which inventory reminders appear on your dashboard."}
              {activeTab === "security" && "Change your password and review available account protection."}
              {activeTab === "billing" && "Review billing availability for this account."}
              {activeTab === "devices" && "Review the current sign-in session."}
            </p>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
            {activeTab === "general" && (
              <form onSubmit={handleSaveProfile} className="max-w-3xl space-y-7">
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40 sm:flex-row sm:items-center">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-slate-200 shadow-sm dark:border-slate-700 dark:bg-slate-700">
                    {previewUrl ? (
                      <img src={previewUrl} alt="Store profile" className="h-full w-full object-cover" />
                    ) : (
                      <UserRound className="h-9 w-9 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900 dark:text-white">Store logo / profile image</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      JPG, PNG, or WebP. Maximum file size: 5 MB.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={handleImageChange}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={!hasOwnerAccount}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-4 w-4" />
                        Choose image
                      </button>
                      {previewUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewUrl(null);
                            setSelectedImage(null);
                            setRemoveImage(true);
                          }}
                          disabled={!hasOwnerAccount}
                          className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {!hasOwnerAccount && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    Store details can only be changed by the shop owner. Your personal password and preferences remain available.
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Store name"
                    name="shop_name"
                    value={profile.shop_name}
                    onChange={handleProfileChange}
                    required
                    maxLength={128}
                    disabled={!hasOwnerAccount}
                    autoComplete="organization"
                  />
                  <Field
                    label="Contact email"
                    name="email"
                    type="email"
                    value={profile.email}
                    onChange={handleProfileChange}
                    required
                    maxLength={256}
                    disabled={!hasOwnerAccount}
                    autoComplete="email"
                  />
                  <Field
                    label="Phone number(s)"
                    name="phone"
                    type="tel"
                    value={profile.phone}
                    onChange={handleProfileChange}
                    required
                    placeholder="e.g. 0771234567"
                    disabled={!hasOwnerAccount}
                    autoComplete="tel"
                  />
                  <Field
                    label="Store address"
                    name="address"
                    value={profile.address}
                    onChange={handleProfileChange}
                    maxLength={256}
                    disabled={!hasOwnerAccount}
                    autoComplete="street-address"
                  />
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Currency</span>
                    <input
                      value="LKR - Sri Lankan Rupee"
                      readOnly
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    />
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Currency is fixed to LKR so stored prices and reports stay accurate.
                    </span>
                  </label>
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                  <h3 className="font-semibold text-slate-900 dark:text-white">App preferences</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <Moon className="h-5 w-5 text-slate-500" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-slate-800 dark:text-white">Dark mode</p>
                          <p className="text-xs text-slate-500">Saved in this browser</p>
                        </div>
                      </div>
                      <Toggle enabled={theme === "dark"} onChange={toggleTheme} label="Toggle dark mode" />
                    </div>
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Language</span>
                      <select
                        value={language}
                        onChange={(event) => setLanguage(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="en">English</option>
                        <option value="si">Sinhala</option>
                      </select>
                    </label>
                  </div>
                </div>

                {profileNotice && (
                  <p role={profileNotice.type === "error" ? "alert" : "status"} className={clsx("rounded-xl border px-4 py-3 text-sm", noticeClass(profileNotice))}>
                    {profileNotice.text}
                  </p>
                )}

                <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
                  <button
                    type="submit"
                    disabled={!hasOwnerAccount || savingProfile}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingProfile ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            )}

            {activeTab === "notifications" && (
              <div className="max-w-3xl">
                <div className="flex items-center justify-between gap-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">Show low-stock alerts on dashboard</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Show or hide the inventory alert panel. This preference is saved in this browser.
                    </p>
                  </div>
                  <Toggle
                    enabled={showStockAlerts}
                    onChange={handleStockAlertToggle}
                    label="Show low-stock alerts on dashboard"
                  />
                </div>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  Email and push notifications are not configured for this app yet.
                </p>
              </div>
            )}

            {activeTab === "security" && (
              <div className="max-w-3xl space-y-6">
                <form onSubmit={handlePasswordChange} className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:p-5">
                  <div className="flex items-start gap-3">
                    <LockKeyhole className="mt-0.5 h-5 w-5 text-primary-600" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">Change password</h3>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Confirm your current password before setting a new one.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Current password"
                      type="password"
                      autoComplete="current-password"
                      value={passwords.current}
                      onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))}
                      required
                    />
                    <span className="hidden sm:block" />
                    <Field
                      label="New password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      value={passwords.next}
                      onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))}
                      required
                    />
                    <Field
                      label="Confirm new password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      value={passwords.confirm}
                      onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))}
                      required
                    />
                  </div>
                  {securityNotice && (
                    <p role={securityNotice.type === "error" ? "alert" : "status"} className={clsx("rounded-xl border px-4 py-3 text-sm", noticeClass(securityNotice))}>
                      {securityNotice.text}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {changingPassword ? "Updating..." : "Update password"}
                  </button>
                </form>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                  <h3 className="font-semibold text-amber-900 dark:text-amber-200">Two-factor authentication</h3>
                  <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                    Two-factor sign-in is not available yet. No inactive toggle is shown; password changes are available above.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "billing" && (
              <div className="max-w-3xl rounded-xl border border-slate-200 p-5 dark:border-slate-700">
                <div className="flex items-start gap-3">
                  <CreditCard className="mt-0.5 h-5 w-5 text-slate-500" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">Billing is not connected</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      This installation has no subscription or payment-provider integration, so there are no billing actions to manage here.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "devices" && (
              <div className="max-w-3xl space-y-4">
                <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <Smartphone className="mt-0.5 h-5 w-5 text-primary-600" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">This browser</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      You are signed in as {user?.email || user?.name || "your account"} on this device.
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      The current sign-in system does not track or revoke sessions on other devices.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out of this device
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import { apiFetch } from "@/lib/api";
import { useGlobalError } from "@/components/GlobalErrorProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatNumber, toEnglishDigits } from "@/i18n/numbers";
import { formatDate as formatLocalizedDate } from "@/i18n/date";
import LocalizedDatePicker from "@/components/common/LocalizedDatePicker";

interface Employee {
  id: number;
  user: number | null;
  first_name: string;
  last_name: string;
  role: string;
  activation_code: string | null;
  phone: string;
  national_id: string;
  department: string;
  position: string;
  hire_date: string | null;
  salary: string | null;
  is_active: boolean;
  notes: string;
  created_at: string;
}

interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface PaginatedResponse<T> {
  results: T[];
}

const EMPLOYEE_ROLES = [
  { value: "RECEPTION", label: "Reception" },
  { value: "HOUSEKEEPING", label: "Housekeeping" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "INVENTORY", label: "Inventory" },
  { value: "MANAGER", label: "Manager" },
];

const translations: Record<string, string> = {
  Employees: "کارکنان",
  "Manage hotel employees, roles, departments, and account activation.":
    "کارکنان هتل، نقش‌های سیستمی، دپارتمان‌ها و فعال‌سازی حساب‌ها را مدیریت کنید.",
  "Add Employee": "افزودن کارمند",
  "Employee summary": "خلاصه کارکنان",
  "Total Employees": "تعداد کل کارکنان",
  "All employee records": "تمام سوابق کارکنان",
  "Active Employees": "کارکنان فعال",
  "Employees marked as active": "کارکنانی که وضعیت فعال دارند",
  Departments: "دپارتمان‌ها",
  "inactive employee(s)": "کارمند غیرفعال",
  "Search & Filter": "جستجو و فیلتر",
  "Search Employee": "جستجوی کارمند",
  "Name, phone, position, role...": "نام، تلفن، سمت، نقش و...",
  Department: "دپارتمان",
  "All Departments": "همه دپارتمان‌ها",
  Status: "وضعیت",
  "All Statuses": "همه وضعیت‌ها",
  Active: "فعال",
  Inactive: "غیرفعال",
  Showing: "نمایش",
  of: "از",
  employees: "کارمند",
  "Clear Filters": "پاک کردن فیلترها",
  "Loading employees...": "در حال بارگذاری کارکنان...",
  "No employees found": "کارمندی پیدا نشد",
  "Try changing your search terms or filters.":
    "عبارت جستجو یا فیلترهای خود را تغییر دهید.",
  "All Employees": "همه کارکنان",
  "Employee details, roles, and account status.":
    "اطلاعات کارکنان، نقش‌ها و وضعیت حساب کاربری.",
  Employee: "کارمند",
  "System Role": "نقش سیستمی",
  Phone: "تلفن",
  Position: "سمت شغلی",
  "Hire Date": "تاریخ استخدام",
  Salary: "حقوق",
  Actions: "عملیات",
  "Account linked": "حساب کاربری متصل است",
  "Awaiting activation": "در انتظار فعال‌سازی",
  "View Code": "مشاهده کد",
  Deactivate: "غیرفعال کردن",
  Rehire: "استخدام مجدد",
  Edit: "ویرایش",
  "Edit Employee": "ویرایش کارمند",
  "Update the employee's information.": "اطلاعات کارمند را ویرایش کنید.",
  "Register the employee before they create their own account.":
    "پیش از ایجاد حساب کاربری توسط کارمند، اطلاعات او را ثبت کنید.",
  "Close form": "بستن فرم",
  "First Name": "نام",
  "Last Name": "نام خانوادگی",
  "Select System Role": "انتخاب نقش سیستمی",
  "This role determines which parts of the system the employee can access.":
    "این نقش مشخص می‌کند کارمند به کدام بخش‌های سیستم دسترسی داشته باشد.",
  "The role cannot be changed after the employee activates their account.":
    "پس از فعال‌سازی حساب کارمند، امکان تغییر نقش وجود ندارد.",
  "National ID": "کد ملی",
  "Enter exactly 11 English digits.": "شماره تلفن باید دقیقاً ۱۱ رقم باشد.",
  "10-digit National ID": "کد ملی ۱۰ رقمی",
  "Optional. If entered, exactly 10 English digits.":
    "اختیاری؛ در صورت ورود، باید دقیقاً ۱۰ رقم باشد.",
  "e.g. Front Desk": "مثلاً پذیرش",
  "Job Position": "عنوان شغلی",
  "e.g. Receptionist": "مثلاً مسئول پذیرش",
  "Select hire date": "انتخاب تاریخ استخدام",
  Notes: "توضیحات",
  "Additional information...": "اطلاعات تکمیلی...",
  Cancel: "انصراف",
  "Saving...": "در حال ذخیره...",
  "Save Changes": "ذخیره تغییرات",
  "Register Employee": "ثبت کارمند",
  "Employee Registered": "کارمند ثبت شد",
  "Activation Code": "کد فعال‌سازی",
  "Give this activation code to the employee. They will use it to create their own username and password.":
    "این کد فعال‌سازی را در اختیار کارمند قرار دهید. او با استفاده از این کد می‌تواند نام کاربری و رمز عبور خود را ایجاد کند.",
  "One-time activation code": "کد فعال‌سازی یک‌بارمصرف",
  "Store this code securely and share it only with the intended employee. It should be used once.":
    "این کد را در محل امن نگهداری کنید و فقط در اختیار کارمند موردنظر قرار دهید. کد فقط یک‌بار قابل استفاده است.",
  "Copy Code": "کپی کد",
  Close: "بستن",
  "Activation code copied successfully.": "کد فعال‌سازی با موفقیت کپی شد.",
  "Deactivate Employee": "غیرفعال کردن کارمند",
  "Rehire Employee": "استخدام مجدد کارمند",
  "Are you sure you want to": "آیا مطمئن هستید که می‌خواهید",
  deactivate: "غیرفعال کنید",
  rehire: "مجدداً استخدام کنید",
  "Please wait...": "لطفاً صبر کنید...",
  "Please enter the employee's first and last name.":
    "لطفاً نام و نام خانوادگی کارمند را وارد کنید.",
  "Please select a system role.": "لطفاً نقش سیستمی را انتخاب کنید.",
  "Phone number must contain exactly 11 English digits.":
    "شماره تلفن باید دقیقاً ۱۱ رقم باشد.",
  "National ID must contain exactly 10 English digits.":
    "کد ملی باید دقیقاً ۱۰ رقم باشد.",
  "Please enter the employee's job position.":
    "لطفاً عنوان شغلی کارمند را وارد کنید.",
  "Please enter a valid salary.": "لطفاً مبلغ حقوق معتبر وارد کنید.",
  "Salary cannot be negative.": "حقوق نمی‌تواند منفی باشد.",
  "Employee information updated successfully.":
    "اطلاعات کارمند با موفقیت به‌روزرسانی شد.",
  "Employee was created, but no activation code was returned. Check the backend response.":
    "کارمند ثبت شد، اما کد فعال‌سازی دریافت نشد. پاسخ سرور را بررسی کنید.",
  "Failed to load employees.": "بارگذاری کارکنان ناموفق بود.",
  "Failed to save employee.": "ذخیره اطلاعات کارمند ناموفق بود.",
  "This employee does not have a pending activation code.":
    "این کارمند کد فعال‌سازی در انتظار استفاده ندارد.",
  "Failed to update employee status.": "به‌روزرسانی وضعیت کارمند ناموفق بود.",
  "Could not copy the code. Please select and copy it manually.":
    "کپی کردن کد ممکن نبود. لطفاً کد را انتخاب و به‌صورت دستی کپی کنید.",
  "Employee #": "کارمند شماره ",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-50";

const cardClass = "rounded-2xl border border-gray-200 bg-white shadow-sm";

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

function getListData<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) return data;

  if (
    data &&
    typeof data === "object" &&
    "results" in data &&
    Array.isArray(data.results)
  ) {
    return data.results;
  }

  return [];
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback;
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  return words.length
    ? words
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("")
    : "E";
}

function getRoleLabel(role: string, language: "fa" | "en") {
  const labels: Record<string, { fa: string; en: string }> = {
    RECEPTION: { fa: "پذیرش", en: "Reception" },
    HOUSEKEEPING: { fa: "خانه‌داری", en: "Housekeeping" },
    MAINTENANCE: { fa: "تأسیسات و تعمیرات", en: "Maintenance" },
    INVENTORY: { fa: "انبارداری", en: "Inventory" },
    MANAGER: { fa: "مدیر", en: "Manager" },
  };

  return labels[role]?.[language] ?? role ?? "-";
}

export default function EmployeesPage() {
  const { showGlobalError } = useGlobalError();
  const { language, direction } = useLanguage();
  const isPersian = language === "fa";

  const t = (value: string) =>
    isPersian ? (translations[value] ?? value) : value;

  const number = (value: number) => formatNumber(value, language);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const [showStatusModal, setShowStatusModal] = useState(false);
  const [employeeForStatus, setEmployeeForStatus] = useState<Employee | null>(
    null,
  );

  const [actionLoading, setActionLoading] = useState(false);

  const [activationCode, setActivationCode] = useState("");
  const [activationCodeTitle, setActivationCodeTitle] = useState(
    "Employee Registered",
  );
  const [showActivationCode, setShowActivationCode] = useState(false);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    role: "",
    phone: "",
    national_id: "",
    department: "",
    position: "",
    hire_date: "",
    salary: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [employeesData, usersData, currentUserData] = await Promise.all([
        apiFetch("/employees/"),
        apiFetch("/users/"),
        apiFetch("/users/me/"),
      ]);

      setEmployees(
        getListData<Employee>(
          employeesData as Employee[] | PaginatedResponse<Employee>,
        ),
      );

      setUsers(
        getListData<User>(usersData as User[] | PaginatedResponse<User>),
      );
      setCurrentUserId((currentUserData as User).id);
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to load employees."));
    } finally {
      setLoading(false);
    }
  }, [showGlobalError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function getEmployeeName(employee: Employee) {
    const name =
      `${employee.first_name || ""} ${employee.last_name || ""}`.trim();

    if (name) return name;

    if (employee.user !== null) {
      const user = users.find((item) => item.id === employee.user);

      if (user) {
        const fullName =
          `${user.first_name || ""} ${user.last_name || ""}`.trim();

        return fullName || user.username;
      }
    }

    return `${t("Employee #")}${number(employee.id)}`;
  }

  function openAddModal() {
    setError("");
    setSuccessMessage("");
    setEditingEmployee(null);

    setForm({
      first_name: "",
      last_name: "",
      role: "",
      phone: "",
      national_id: "",
      department: "",
      position: "",
      hire_date: "",
      salary: "",
      notes: "",
    });

    setShowModal(true);
  }

  function openEditModal(employee: Employee) {
    setError("");
    setSuccessMessage("");
    setEditingEmployee(employee);

    setForm({
      first_name: employee.first_name || "",
      last_name: employee.last_name || "",
      role: employee.role || "RECEPTION",
      phone: employee.phone || "",
      national_id: employee.national_id || "",
      department: employee.department || "",
      position: employee.position || "",
      hire_date: employee.hire_date || "",
      salary: employee.salary || "",
      notes: employee.notes || "",
    });

    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingEmployee(null);
    setError("");
  }

  function handleChange(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;

    let normalizedValue = value;

    if (["phone", "national_id", "salary"].includes(name)) {
      normalizedValue = toEnglishDigits(value);
    }

    if (name === "salary") {
      normalizedValue = normalizedValue.replace(/٫/g, ".");
    }

    setForm((previous) => ({
      ...previous,
      [name]: normalizedValue,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError(t("Please enter the employee's first and last name."));
      return;
    }

    if (!form.role) {
      setError(t("Please select a system role."));
      return;
    }

    if (!/^[0-9]{11}$/.test(form.phone)) {
      setError(t("Phone number must contain exactly 11 English digits."));
      return;
    }

    if (form.national_id && !/^[0-9]{10}$/.test(form.national_id)) {
      setError(t("National ID must contain exactly 10 English digits."));
      return;
    }

    if (!form.position.trim()) {
      setError(t("Please enter the employee's job position."));
      return;
    }

    if (form.salary && !Number.isFinite(Number(form.salary))) {
      setError(t("Please enter a valid salary."));
      return;
    }

    if (form.salary && Number(form.salary) < 0) {
      setError(t("Salary cannot be negative."));
      return;
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      role: form.role,
      phone: form.phone.trim(),
      national_id: form.national_id.trim(),
      department: form.department.trim(),
      position: form.position.trim(),
      hire_date: form.hire_date || null,
      salary: form.salary || null,
      notes: form.notes.trim(),
    };

    try {
      setActionLoading(true);

      if (editingEmployee) {
        await apiFetch(`/employees/${editingEmployee.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        closeModal();
        await loadData();
        setSuccessMessage("Employee information updated successfully.");
      } else {
        const result = (await apiFetch("/employees/", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            user: null,
          }),
        })) as Employee;

        closeModal();
        await loadData();

        if (result.activation_code) {
          setActivationCodeTitle("Employee Registered");
          setCopySuccess(false);
          setActivationCode(result.activation_code);
          setShowActivationCode(true);
        } else {
          showGlobalError(
            "Employee was created, but no activation code was returned. Check the backend response.",
          );
        }
      }
    } catch (err) {
      showGlobalError(getErrorMessage(err, "Failed to save employee."));
    } finally {
      setActionLoading(false);
    }
  }

  function openActivationCode(employee: Employee) {
    if (!employee.activation_code || employee.user !== null) {
      showGlobalError("This employee does not have a pending activation code.");
      return;
    }

    setCopySuccess(false);
    setActivationCodeTitle("Activation Code");
    setActivationCode(employee.activation_code);
    setShowActivationCode(true);
  }

  async function toggleEmployeeStatus(id: number) {
    try {
      setActionLoading(true);

      await apiFetch(`/employees/${id}/toggle_status/`, {
        method: "POST",
      });

      setShowStatusModal(false);
      setEmployeeForStatus(null);

      await loadData();
    } catch (err) {
      showGlobalError(
        getErrorMessage(err, "Failed to update employee status."),
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function copyActivationCode() {
    try {
      await navigator.clipboard.writeText(activationCode);
      setCopySuccess(true);
    } catch {
      setCopySuccess(false);
      showGlobalError(
        "Could not copy the code. Please select and copy it manually.",
      );
    }
  }

  const departments = Array.from(
    new Set(
      employees
        .map((employee) => employee.department?.trim())
        .filter((department): department is string => Boolean(department)),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const searchText = search.trim().toLowerCase();

  const filteredEmployees = employees.filter((employee) => {
    const searchableValues = [
      getEmployeeName(employee),
      employee.first_name || "",
      employee.last_name || "",
      employee.phone || "",
      employee.national_id || "",
      employee.department || "",
      employee.position || "",
      employee.role || "",
    ];

    const matchesSearch = searchableValues.some((value) =>
      value.toLowerCase().includes(searchText),
    );

    const matchesDepartment =
      departmentFilter === "ALL" || employee.department === departmentFilter;

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && employee.is_active) ||
      (statusFilter === "INACTIVE" && !employee.is_active);

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  const activeEmployees = employees.filter(
    (employee) => employee.is_active,
  ).length;

  const inactiveEmployees = employees.length - activeEmployees;
  const departmentCount = departments.length;

  const tableHeadings = [
    "Employee",
    "System Role",
    "Phone",
    "Department",
    "Position",
    "Hire Date",
    "Salary",
    "Status",
    "Actions",
  ];

  function formatSalary(salary: string | null) {
    if (salary === null || salary === "") return "-";

    const amount = Number(salary);

    return Number.isFinite(amount)
      ? formatNumber(amount, language, { maximumFractionDigits: 2 })
      : salary;
  }

  function formatHireDate(value: string | null) {
    if (!value) return "-";
    return formatLocalizedDate(value.slice(0, 10), language);
  }

  return (
    <div dir={direction} className="min-w-0 space-y-6 sm:space-y-8">
      <header className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            {t("Employees")}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 sm:text-base">
            {t(
              "Manage hotel employees, roles, departments, and account activation.",
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className={primaryButtonClass}
        >
          <span className="text-lg" aria-hidden="true">
            +
          </span>
          {t("Add Employee")}
        </button>
      </header>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {t(successMessage)}
        </div>
      )}

      <section
        aria-label={t("Employee summary")}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <article className={`${cardClass} p-5`}>
          <p className="text-sm font-medium text-gray-500">
            {t("Total Employees")}
          </p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {number(employees.length)}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            {t("All employee records")}
          </p>
        </article>

        <article className={`${cardClass} p-5`}>
          <p className="text-sm font-medium text-gray-500">
            {t("Active Employees")}
          </p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {number(activeEmployees)}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            {t("Employees marked as active")}
          </p>
        </article>

        <article className={`${cardClass} p-5 sm:col-span-2 xl:col-span-1`}>
          <p className="text-sm font-medium text-gray-500">
            {t("Departments")}
          </p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {number(departmentCount)}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            {number(inactiveEmployees)} {t("inactive employee(s)")}
          </p>
        </article>
      </section>

      <section className={cardClass}>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          className="flex w-full items-center justify-between px-5 py-4 text-start"
        >
          <span className="text-sm font-medium text-gray-700">
            {isPersian ? "🔍 جستجو و فیلتر" : "🔍 Search & Filter"}
          </span>
          <span className="text-sm text-gray-400">
            {showFilters ? "⌃" : "⌄"}
          </span>
        </button>

        {showFilters && (
          <div className="border-t border-gray-100 px-5 py-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="employee-search"
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  {t("Search Employee")}
                </label>
                <input
                  id="employee-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Name, phone, position, role...")}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="department-filter"
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  {t("Department")}
                </label>
                <select
                  id="department-filter"
                  value={departmentFilter}
                  onChange={(event) => setDepartmentFilter(event.target.value)}
                  className={inputClass}
                >
                  <option value="ALL">{t("All Departments")}</option>
                  {departments.map((department) => (
                    <option key={department} value={department}>
                      {department}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="status-filter"
                  className="mb-1.5 block text-xs font-medium text-gray-600"
                >
                  {t("Status")}
                </label>
                <select
                  id="status-filter"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className={inputClass}
                >
                  <option value="ALL">{t("All Statuses")}</option>
                  <option value="ACTIVE">{t("Active")}</option>
                  <option value="INACTIVE">{t("Inactive")}</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-500">
                {t("Showing")} {number(filteredEmployees.length)} {t("of")}{" "}
                {number(employees.length)} {t("employees")}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDepartmentFilter("ALL");
                  setStatusFilter("ALL");
                }}
                className="text-sm font-medium text-gray-600 hover:text-gray-900"
              >
                {t("Clear Filters")}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={`${cardClass} min-w-0`}>
        {loading ? (
          <div className="p-10 text-center" role="status">
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
            <p className="text-sm font-medium text-gray-700">
              {t("Loading employees...")}
            </p>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              {t("No employees found")}
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              {t("Try changing your search terms or filters.")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  {t("All Employees")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {t("Employee details, roles, and account status.")}
                </p>
              </div>
              <span className="inline-flex self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                {number(filteredEmployees.length)}{" "}
                {isPersian ? "کارمند" : "employee(s)"}
              </span>
            </div>

            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[1150px] text-start">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    {tableHeadings.map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="whitespace-nowrap px-4 py-4 text-start text-xs font-semibold uppercase tracking-wide text-gray-500"
                      >
                        {t(heading)}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredEmployees.map((employee) => {
                    const employeeName = getEmployeeName(employee);
                    const isCurrentUser = employee.user === currentUserId;

                    return (
                      <tr
                        key={employee.id}
                        className="transition-colors hover:bg-blue-50/40"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                              {getInitials(employeeName)}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">
                                {employeeName}
                              </p>
                              <p className="mt-1 text-xs text-gray-500">
                                {isPersian ? "شناسه: " : "ID: "}
                                {number(employee.id)} ·{" "}
                                {employee.user !== null
                                  ? t("Account linked")
                                  : t("Awaiting activation")}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                          {getRoleLabel(employee.role, language)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                          {employee.phone || "-"}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-600">
                          {employee.department || "-"}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-600">
                          {employee.position || "-"}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-sm text-gray-600">
                          {formatHireDate(employee.hire_date)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-gray-800">
                          {formatSalary(employee.salary)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                              employee.is_active
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                                : "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                employee.is_active
                                  ? "bg-emerald-500"
                                  : "bg-red-500"
                              }`}
                            />
                            {employee.is_active ? t("Active") : t("Inactive")}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {!employee.user && employee.activation_code && (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => openActivationCode(employee)}
                                className="whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                              >
                                {t("View Code")}
                              </button>
                            )}

                            {!isCurrentUser && (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  setEmployeeForStatus(employee);
                                  setShowStatusModal(true);
                                }}
                                className={`whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold ${
                                  employee.is_active
                                    ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {employee.is_active
                                  ? t("Deactivate")
                                  : t("Rehire")}
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => openEditModal(employee)}
                              className="whitespace-nowrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-blue-50"
                            >
                              {t("Edit")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {showModal && (
        <div
          dir={direction}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-950/50 p-3 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !actionLoading) {
              closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-modal-title"
            className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <h2
                  id="employee-modal-title"
                  className="text-xl font-bold text-gray-900"
                >
                  {editingEmployee ? t("Edit Employee") : t("Add Employee")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {editingEmployee
                    ? t("Update the employee's information.")
                    : t(
                        "Register the employee before they create their own account.",
                      )}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={actionLoading}
                aria-label={t("Close form")}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-2xl text-gray-400 hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-first-name"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("First Name")} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-first-name"
                    name="first_name"
                    value={form.first_name}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="employee-last-name"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Last Name")} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-last-name"
                    name="last_name"
                    value={form.last_name}
                    onChange={handleChange}
                    required
                    maxLength={150}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="employee-role"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  {t("System Role")} <span className="text-red-500">*</span>
                </label>
                <select
                  id="employee-role"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  required
                  disabled={Boolean(editingEmployee?.user)}
                  className={inputClass}
                >
                  <option value="">{t("Select System Role")}</option>

                  {EMPLOYEE_ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {getRoleLabel(role.value, language)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  {t(
                    "This role determines which parts of the system the employee can access.",
                  )}
                </p>
                {editingEmployee?.user && (
                  <p className="mt-1 text-xs text-amber-700">
                    {t(
                      "The role cannot be changed after the employee activates their account.",
                    )}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-phone"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Phone")} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-phone"
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    maxLength={11}
                    inputMode="numeric"
                    placeholder="09123456789"
                    className={inputClass}
                    dir="ltr"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    {t("Enter exactly 11 English digits.")}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="employee-national-id"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("National ID")}
                  </label>
                  <input
                    id="employee-national-id"
                    type="text"
                    name="national_id"
                    value={form.national_id}
                    onChange={handleChange}
                    maxLength={10}
                    inputMode="numeric"
                    placeholder={t("10-digit National ID")}
                    className={inputClass}
                    dir="ltr"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    {t("Optional. If entered, exactly 10 English digits.")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-department"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Department")}
                  </label>
                  <input
                    id="employee-department"
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    placeholder={t("e.g. Front Desk")}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="employee-position"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Job Position")} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="employee-position"
                    name="position"
                    value={form.position}
                    onChange={handleChange}
                    required
                    placeholder={t("e.g. Receptionist")}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="employee-hire-date"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Hire Date")}
                  </label>
                  <LocalizedDatePicker
                    value={form.hire_date}
                    onChange={(value) =>
                      setForm((previous) => ({
                        ...previous,
                        hire_date: value,
                      }))
                    }
                    placeholder={t("Select hire date")}
                    className="w-full"
                  />
                </div>

                <div>
                  <label
                    htmlFor="employee-salary"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    {t("Salary")}
                  </label>
                  <input
                    id="employee-salary"
                    type="text"
                    inputMode="decimal"
                    name="salary"
                    value={form.salary}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    className={inputClass}
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="employee-notes"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  {t("Notes")}
                </label>
                <textarea
                  id="employee-notes"
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder={t("Additional information...")}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={actionLoading}
                  className={secondaryButtonClass}
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className={primaryButtonClass}
                >
                  {actionLoading
                    ? t("Saving...")
                    : editingEmployee
                      ? t("Save Changes")
                      : t("Register Employee")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showActivationCode && (
        <div
          dir={direction}
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-gray-950/60 p-4 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activation-code-title"
            className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-2xl text-emerald-600">
              ✓
            </div>

            <h2
              id="activation-code-title"
              className="mt-4 text-xl font-bold text-gray-900"
            >
              {t(activationCodeTitle)}
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              {t(
                "Give this activation code to the employee. They will use it to create their own username and password.",
              )}
            </p>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                {t("One-time activation code")}
              </p>
              <p
                dir="ltr"
                className="mt-2 break-all font-mono text-sm text-gray-900"
              >
                {activationCode}
              </p>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              {t(
                "Store this code securely and share it only with the intended employee. It should be used once.",
              )}
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void copyActivationCode()}
                className={`${primaryButtonClass} flex-1`}
              >
                {t("Copy Code")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActivationCode(false);
                  setActivationCode("");
                  setCopySuccess(false);
                }}
                className={`${secondaryButtonClass} flex-1`}
              >
                {t("Close")}
              </button>
            </div>

            {copySuccess && (
              <p
                role="status"
                className="mt-3 text-center text-sm font-medium text-emerald-700"
              >
                {t("Activation code copied successfully.")}
              </p>
            )}
          </div>
        </div>
      )}

      {showStatusModal && employeeForStatus && (
        <div
          dir={direction}
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !actionLoading) {
              setShowStatusModal(false);
              setEmployeeForStatus(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-status-title"
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <h2
              id="employee-status-title"
              className="text-xl font-bold text-gray-900"
            >
              {employeeForStatus.is_active
                ? t("Deactivate Employee")
                : t("Rehire Employee")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              {t("Are you sure you want to")}{" "}
              {employeeForStatus.is_active ? t("deactivate") : t("rehire")}{" "}
              <strong>{getEmployeeName(employeeForStatus)}</strong>؟
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setShowStatusModal(false);
                  setEmployeeForStatus(null);
                }}
                className={secondaryButtonClass}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void toggleEmployeeStatus(employeeForStatus.id)}
                className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                  employeeForStatus.is_active
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {actionLoading
                  ? t("Please wait...")
                  : employeeForStatus.is_active
                    ? t("Deactivate")
                    : t("Rehire")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

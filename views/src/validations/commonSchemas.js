// Same rules the old Validation.js applied through data-validation attributes
export const rules = {
  required: (message = "This field is required.") => (v) => (String(v ?? "").trim() ? "" : message),
  email: (message = "Please enter a valid email address (e.g., example@domain.com).") => (v) =>
    !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : message,
  mobile: (message = "Please enter a valid mobile number starting with 6-9 and 10 digits long.") => (v) =>
    !v || /^[6-9]\d{9}$/.test(v) ? "" : message,
};

// Returns { fieldName: message } with the first failing rule of each field
export function validate(values, schema) {
  const errors = {};
  Object.entries(schema).forEach(([field, checks]) => {
    const message = checks.map((check) => check(values[field])).find(Boolean);
    if (message) errors[field] = message;
  });
  return errors;
}

export const employeeSchema = (isEdit) => ({
  name: [rules.required("Please Enter Name")],
  username: [rules.required("Please Enter UserName")],
  password: isEdit ? [] : [rules.required("Please Enter Password")],
  gender: [rules.required("Please Enter Gender")],
  phoneNumber: [rules.required("Please Enter Phone Number"), rules.mobile()],
  email: [rules.email()],
  emerContMobile: [rules.mobile()],
});

export const hotelSchema = {
  hotelName: [rules.required("Hotel name is required.")],
  state: [rules.required("State is required.")],
  city: [rules.required("City is required.")],
  location: [rules.required("Location is required.")],
  starCategory: [rules.required("Star category is required.")],
  totalRooms: [rules.required("Total rooms is required.")],
};

export const vendorSchema = {
  vendorName: [rules.required("Vendor name is required.")],
  contactPerson: [rules.required("Contact person is required.")],
  phoneNumber: [rules.required("Phone number is required."), rules.mobile()],
  email: [rules.email()],
  state: [rules.required("State is required.")],
  city: [rules.required("City is required.")],
  vendorType: [rules.required("Vendor type is required.")],
};

export const companySchema = {
  companyName: [rules.required()],
  regNumber: [rules.required()],
  mobile: [rules.required(), (v) => (/^\d{10}$/.test(v) ? "" : "Mobile number must be 10 digits.")],
  email: [rules.required(), rules.email()],
  gstNumber: [rules.required()],
  address: [rules.required()],
  state: [rules.required()],
  zipCode: [rules.required()],
  regDate: [rules.required()],
};

export const clientSchema = {
  clientType: [rules.required("Client type is required.")],
  clientName: [rules.required("Client name is required.")],
  phoneNumber: [rules.required("Primary phone is required."), rules.mobile()],
  email: [rules.email()],
};

export const leadSchema = {
  ...clientSchema,
  event_type: [rules.required("Event type is required.")],
  leadstate: [rules.required("Lead state is required.")],
  venue: [rules.required("Venue is required.")],
  event_date: [rules.required("Event date is required.")],
  lead_source: [rules.required("Lead source is required.")],
  lead_status: [rules.required("Lead status is required.")],
  leadpriority: [rules.required("Lead priority is required.")],
  next_followup: [rules.required("Next follow-up is required.")],
};

// ---------- Lead Entry Form ----------
// Step 1. existing = true ho to client ke fields locked hain, unki jaanch nahi hoti.
export function validateLeadEntry(values, pocs, existing) {
  const schema = {
    location: [rules.required("Location is required.")],
    event_date: [rules.required("Date of event is required.")],
    next_followup: [rules.required("Follow up is required.")],
    people_count: [(v) => (!v || /^\d+$/.test(v) ? "" : "Enter a whole number, 0 or more.")],
  };
  if (!existing) {
    Object.assign(schema, {
      clientType: [rules.required("Client type is required.")],
      registrationDate: [rules.required("Registration date is required.")],
      clientName: [rules.required("Client name is required.")],
      phoneNumber: [rules.required("Phone is required."), rules.mobile()],
      email: [rules.email()],
    });
  }
  const errors = validate(values, schema);
  if (!existing && values.clientType === "key-account" && (!pocs.length || pocs.some((p) => !p.name?.trim() || !p.contact?.trim()))) {
    errors.pocDetails = "Each point of contact needs a name and contact number.";
  }
  return errors;
}

// Step 2
export const validateLeadStatus = (values) =>
  validate(values, {
    event_type: [rules.required("Event type is required.")],
    lead_status: [rules.required("Lead status is required.")],
    leadpriority: [rules.required("Priority is required.")],
    next_followup: [rules.required("Next follow up is required.")],
  });

// The backend uses different keys for error text: message / msg / error
export function getErrorMessage(error, fallback = "Something went wrong") {
  const data = error?.response?.data;
  if (typeof data === "string" && data && !data.startsWith("<")) return data;
  return data?.message || data?.msg || data?.error || error?.message || fallback;
}

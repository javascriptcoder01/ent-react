export default function AuthLayout({ children }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-md p-8">
        <img src="/images/trvme-logo.png" alt="Company Logo" className="mx-auto mb-6 h-10" />
        {children}
      </div>
    </main>
  );
}

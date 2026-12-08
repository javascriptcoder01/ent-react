import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-6xl text-danger">404</h1>
      <p className="mt-4 text-lg">Oops! The page you are looking for does not exist.</p>
      <p className="mb-6">It might have been moved, deleted, or the URL may be incorrect.</p>
      <Link to="/" className="btn btn-primary"><i className="bx bx-home" /> Return to Home</Link>
    </div>
  );
}

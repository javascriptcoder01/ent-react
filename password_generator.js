// Usage: node password_generator.js <password>
import bcrypt from "bcryptjs";

const password = process.argv[2];

if (!password) {
  console.error("Usage: node password_generator.js <password>");
  process.exit(1);
}

const hash = await bcrypt.hash(password, 10);
console.log("Generated Hash:", hash);
console.log("Match:", await bcrypt.compare(password, hash));

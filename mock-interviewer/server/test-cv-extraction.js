// Test script for CV extraction
import dotenv from "dotenv";
dotenv.config();

import { extractCVData } from "./services/ai.js";

// Sample CV text for testing
const sampleCV = `
John Smith
Senior Backend Engineer

EXPERIENCE
Google (2020-2024) - Senior Backend Engineer
- Designed and implemented scalable microservices handling 10M+ requests/day
- Led migration from monolith to Kubernetes-based architecture
- Improved API latency by 40% through caching and query optimization
- Mentored 3 junior engineers and conducted 50+ code reviews

StartupXYZ (2018-2020) - Backend Engineer
- Built RESTful APIs serving 500K daily active users
- Implemented CI/CD pipelines reducing deployment time from 2h to 15min
- Designed PostgreSQL schema for multi-tenant SaaS platform

PROJECTS
Distributed Task Queue System (2023)
- Built a Redis-based task queue with retry logic and dead-letter handling
- Technologies: Go, Redis, Docker, Kubernetes

Real-time Analytics Dashboard (2022)
- Developed streaming analytics platform processing 1M events/second
- Technologies: Python, Apache Kafka, Apache Flink, React

SKILLS
Languages: Go, Python, Java, TypeScript, SQL
Frameworks: gRPC, FastAPI, Spring Boot, React
Infrastructure: Kubernetes, Docker, AWS, GCP, Terraform
Databases: PostgreSQL, Redis, MongoDB, Elasticsearch

EDUCATION
Stanford University - M.S. Computer Science (2018)
MIT - B.S. Computer Science (2016)
`;

async function testCVExtraction() {
  console.log("🧪 Testing CV Extraction with sample CV...\n");
  console.log("Input CV length:", sampleCV.length, "characters\n");

  try {
    const result = await extractCVData(sampleCV, "Backend Engineer", "Senior");

    console.log("✅ Extraction successful!");
    console.log("\n📋 Extracted JSON:\n");
    console.log(JSON.stringify(result, null, 2));

    // Verify structure
    const requiredFields = ["name", "skills", "projects", "experience", "education"];
    const missing = requiredFields.filter(f => !result[f]);
    if (missing.length === 0) {
      console.log("\n✅ All required fields present:", requiredFields.join(", "));
    } else {
      console.log("\n⚠️ Missing fields:", missing.join(", "));
    }

  } catch (error) {
    console.error("❌ Test failed:", error.message);
    process.exit(1);
  }
}

testCVExtraction();
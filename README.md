# 🍯 Honey Chain – Blockchain-Based Honey Traceability & Smart Hive Monitoring

**Scan the jar, see the journey.**

Honey Chain is a blockchain-based honey traceability and smart hive monitoring application designed to improve transparency, authenticity, and trust in the honey supply chain.

The platform allows customers to track the complete journey of honey, from harvesting to retail, while helping beekeepers monitor hive conditions and identify potential health risks.

## 🌟 Project Overview

Fake and adulterated honey is a growing concern for consumers. Traditional honey supply chains often lack transparency, making it difficult to verify the origin, purity, and handling of honey products.

Honey Chain addresses this problem by combining blockchain technology, QR-code-based traceability, role-based access, and smart hive monitoring.

Every honey batch receives a unique digital identity, allowing stakeholders and customers to access its journey and associated records.

## ✨ Key Features

### 1. Blockchain-Based Honey Traceability
- Creates a unique digital record for every honey batch.
- Records every stage of the honey supply chain.
- Uses SHA-256 hashing to link blocks together.
- Helps detect unauthorized modifications to previous records.

### 2. QR Code-Based Product Verification
- Generates a unique QR code for each honey batch.
- Allows customers to scan the QR code.
- Displays honey origin, laboratory test results, and supply chain history.
- Improves transparency and consumer confidence.

### 3. Smart Beehive Health Monitoring
- Monitors hive temperature and humidity.
- Displays colony health information.
- Identifies simulated disease indicators.
- Provides warnings about potential hive problems.

**Note:** Hive monitoring data is simulated in the current project. Real-world implementation could integrate sensors installed inside beehives.

### 4. Role-Based Access Control
The application supports different user roles:

- Beekeeper
- Laboratory
- Processor
- Distributor
- Retailer
- Administrator

Each role has access to the operations and information relevant to its responsibilities.

### 5. Honey Supply Chain Management
Tracks the different stages of honey production and distribution:

1. Honey harvesting
2. Laboratory testing
3. Processing
4. Distribution
5. Retail arrival

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | Server-side application framework |
| HTML | Webpage structure |
| CSS | Website styling |
| JavaScript | Frontend functionality |
| SHA-256 | Blockchain hashing |
| QR Codes | Honey batch verification |
| SQLite | Local database storage |

## 📂 Project Structure

```text
honey/
│
├── public/             # Frontend files
│
├── server/             # Backend application
│   ├── index.js        # Main server entry point
│   └── ...
│
├── certs/              # Local certificates (excluded from Git)
├── node_modules/       # Installed dependencies
├── honeychain.db       # Local database (excluded from Git)
│
├── .gitignore
├── package.json
└── package-lock.json
```

## ⚙️ Installation and Setup

### Prerequisites

- Node.js
- npm
- Git

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Navigate to the Project Folder

```bash
cd honey
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Application

```bash
npm start
```

For development:

```bash
npm run dev
```

Open the local address displayed by the server in your browser.

## 🔐 Data Integrity and Security

Honey Chain uses SHA-256 hashing to connect blockchain records.

Each block stores the hash of the previous block, creating a linked chain of records. Changes to previous records can cause hash mismatches, helping identify potential tampering.

The application also uses role-based access to organize user permissions.

## 🎯 Project Objectives

- Improve honey authenticity and traceability.
- Reduce the risk of honey adulteration.
- Increase transparency across the honey supply chain.
- Help customers verify honey product information.
- Support beekeepers through hive health monitoring.
- Build trust between producers, distributors, retailers, and consumers.

## 🚀 Future Enhancements

- Integration with real IoT hive sensors.
- Deployment to a cloud hosting platform.
- Enhanced blockchain verification.
- Advanced hive health analytics.
- Mobile-friendly QR code scanning.
- Improved reporting and notifications.

## 💡 Project Vision

Honey Chain aims to create a more transparent and trustworthy honey ecosystem by connecting blockchain-based traceability with smart beehive monitoring.

**Scan the jar, see the journey.**

---

*Developed as a Node.js and Express.js web application project.*
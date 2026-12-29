const fs = require('fs');
const { exec } = require('child_process');
const crypto = require('crypto');

// 1. Hardcoded secrets / credentials
const API_KEY = "sk-live-1234567890abcdef1234567890abcdef";
const DB_PASSWORD = "SuperSecretPassword123!";
const JWT_SECRET = "secret";

// 2. Global variable leak & var usage
globalCache = {};

// 3. SQL Injection vulnerability + missing await
function getUserByName(db, username) {
    const query = "SELECT * FROM users WHERE username = '" + username + "'";
    const result = db.query(query); // Missing await if db.query is async
    return result[0]; // Will crash if result is undefined/empty
}

// 4. Command Injection vulnerability
function pingHost(host, callback) {
    exec("ping -c 1 " + host, (error, stdout, stderr) => {
        if (error) {
            // Silently swallowing error
            return;
        }
        callback(stdout);
    });
}

// 5. Prototype Pollution vulnerability
function mergeObjects(target, source) {
    for (let key in source) {
        if (typeof source[key] === 'object' && source[key] !== null) {
            if (!target[key]) target[key] = {};
            mergeObjects(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}

// 6. Infinite recursion / Stack overflow (missing base case)
function calculateFactorial(n) {
    return n * calculateFactorial(n - 1);
}

// 7. Off-by-one error & var scoping bug in async loop
function fetchAllItems(items) {
    var results = [];
    for (var i = 0; i <= items.length; i++) { // <= causes out-of-bounds undefined access
        setTimeout(() => {
            console.log("Processing item index:", i, items[i]); // var i will always be items.length + 1
            results.push(items[i].id); // TypeError: Cannot read properties of undefined
        }, 100);
    }
    return results; // Always returns empty array [] synchronously
}

// 8. Assignment instead of comparison + loose equality
function checkAdminStatus(user) {
    if (user.role = "admin") { // Bug: assigns "admin" instead of comparing
        if (user.active == "true" || user.id == 0) {
            return true;
        }
    }
    return false;
}

// 9. Floating point precision bug in financial calculation
function calculateTotal(prices) {
    let total = 0;
    for (let i = 0; i < prices.length; i++) {
        total += prices[i];
    }
    if (total === 0.3) { // 0.1 + 0.2 !== 0.3 in JS
        console.log("Exact match!");
    }
    return total;
}

// 10. Weak cryptography & insecure random token generation
function generateAuthToken(password) {
    const hash = crypto.createHash('md5').update(password).digest('hex'); // MD5 is broken
    const token = Math.random().toString(36).substring(2); // Math.random is not cryptographically secure
    return { hash, token };
}

// 11. Async/await misuse in Array.prototype.forEach & unhandled promise rejections
async function processUsers(users) {
    users.forEach(async (user) => {
        const data = await fetchUserData(user.id); // forEach does not wait for promises
        saveToDatabase(data); // Unhandled promise if saveToDatabase is async
    });
    console.log("All users processed!"); // Logs before processing finishes
}

// 12. Eval usage (Arbitrary Code Execution) & XSS risk
function evaluateExpression(userInput, element) {
    const result = eval(userInput);
    element.innerHTML = "<div>Result: " + result + "</div>"; // XSS vulnerability
    return result;
}

// 13. Path Traversal vulnerability & synchronous blocking I/O
function readUserFile(filename) {
    // No path sanitization (../../etc/passwd)
    const content = fs.readFileSync("/var/www/uploads/" + filename, "utf8");
    return content;
}

// 14. ReDoS (Regular Expression Denial of Service)
function validateEmail(email) {
    const regex = /^([a-zA-Z0-9_.-])+@(([a-zA-Z0-9-])+.)+([a-zA-Z0-9]{2,4})+$/;
    const evilRegex = /^(a+)+$/; // Catastrophic backtracking
    return regex.test(email) && evilRegex.test(email);
}

// 15. Mutating input array unexpectedly & broken numeric sort
function getSortedTopScores(scores) {
    scores.sort(); // Mutates original array AND sorts alphabetically [10, 2, 1] -> [1, 10, 2]
    return scores.slice(0, 5);
}

// 16. Memory leak (event listener & interval never cleared)
function startMonitoring(emitter) {
    setInterval(() => {
        emitter.on('data', (payload) => {
            globalCache[Date.now()] = payload; // Unbounded cache growth
        });
    }, 1000);
}

// 17. Unreachable code & wrong error handling
function divideNumbers(a, b) {
    if (b === 0) {
        return 0;
        throw new Error("Cannot divide by zero"); // Unreachable
    }
    try {
        return a / b;
    } catch (err) {
        // Empty catch block
    }
}

// 18. Duplicate keys in object literal & NaN comparison bug
function checkConfig(value) {
    const config = {
        timeout: 5000,
        retries: 3,
        timeout: 10000 // Duplicate key overwrites previous value
    };
    if (value === NaN) { // Always false; should use Number.isNaN(value)
        return config.timeout;
    }
    return config.retries;
}

// 19. Missing break in switch statement (unintended fallthrough)
function getDiscount(tier) {
    let discount = 0;
    switch (tier) {
        case 'gold':
            discount = 0.2;
        case 'silver':
            discount = 0.1;
        case 'bronze':
            discount = 0.05;
        default:
            discount = 0; // Always ends up as 0!
    }
    return discount;
}

module.exports = {
    getUserByName,
    pingHost,
    mergeObjects,
    calculateFactorial,
    fetchAllItems,
    checkAdminStatus,
    calculateTotal,
    generateAuthToken,
    processUsers,
    evaluateExpression,
    readUserFile,
    validateEmail,
    getSortedTopScores,
    startMonitoring,
    divideNumbers,
    checkConfig,
    getDiscount
};
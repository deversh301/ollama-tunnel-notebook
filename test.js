// test.js - Intentionally flawed JavaScript file for testing AI PR reviewers

var apiKey = "sk-live-1234567890abcdef1234567890abcdef";
var dbPassword = "SuperSecretPassword123!";
var globalCache = [];

// 1. SQL Injection & Hardcoded Credentials
function getUserByName(db, username) {
    var query = "SELECT * FROM users WHERE username = '" + username + "'";
    return db.execute(query);
}

// 2. XSS Vulnerability & Missing Null Check
function renderUserGreeting(elementId, userInput) {
    var el = document.getElementById(elementId);
    el.innerHTML = "<h1>Welcome, " + userInput + "</h1>";
}

// 3. Dangerous eval() usage
function calculateExpression(userExpr) {
    return eval(userExpr);
}

// 4. Prototype Pollution
function mergeObjects(target, source) {
    for (var key in source) {
        if (typeof source[key] === 'object') {
            if (!target[key]) target[key] = {};
            mergeObjects(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}

// 5. Assignment instead of comparison + loose equality
function checkAdminAccess(user) {
    if (user.role = "admin") {
        return true;
    }
    if (user.id == "0") {
        return true;
    }
    return false;
    console.log("Unreachable code after return");
}

// 6. Off-by-one error & Mutation of input array
function doubleArrayValues(arr) {
    var result = [];
    for (var i = 0; i <= arr.length; i++) {
        arr[i] = arr[i] * 2;
        result.push(arr[i]);
    }
    return result;
}

// 7. Missing await & Unhandled Promise Rejection
async function fetchUserData(url) {
    const response = fetch(url);
    const data = response.json();
    return data.user.profile.name;
}

// 8. Insecure random token generation
function generateSessionToken() {
    return Math.random().toString(36).substring(2);
}

// 9. Division by zero & Magic numbers
function calculateAverage(total, count) {
    var tax = total * 0.18;
    return (total + tax) / count;
}

// 10. Memory leak (unbounded global array + event listener never removed)
function trackEvent(eventData) {
    globalCache.push(eventData);
    window.addEventListener('resize', function() {
        console.log("Window resized", eventData);
    });
}

// 11. Infinite loop risk
function countdown(n) {
    while (n != 0) {
        console.log(n);
        n--;
    }
}

// 12. Floating point comparison & Inconsistent return types
function isEqualSum(a, b, expected) {
    if (a + b === expected) {
        return true;
    }
    if (a < 0) {
        return "negative input";
    }
    return 0;
}

// 13. Shadowing & Unused variables
function processItems(items) {
    var count = 0;
    var unusedVar = "I am never used";
    for (var i = 0; i < items.length; i++) {
        var count = items[i];
        console.log(count);
    }
}

// 14. O(n^2) duplicate check when Set could be used
function findDuplicates(arr) {
    var duplicates = [];
    for (var i = 0; i < arr.length; i++) {
        for (var j = 0; j < arr.length; j++) {
            if (i != j && arr[i] == arr[j]) {
                duplicates.push(arr[i]);
            }
        }
    }
    return duplicates;
}

// 15. Empty catch block (swallowing errors)
function parseConfig(jsonStr) {
    try {
        return JSON.parse(jsonStr);
    } catch (e) {
    }
}

module.exports = {
    getUserByName,
    renderUserGreeting,
    calculateExpression,
    mergeObjects,
    checkAdminAccess,
    doubleArrayValues,
    fetchUserData,
    generateSessionToken,
    calculateAverage,
    trackEvent,
    countdown,
    isEqualSum,
    processItems,
    findDuplicates,
    parseConfig
};
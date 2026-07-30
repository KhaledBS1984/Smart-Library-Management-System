// ==========================================
// 1. OBSERVER PATTERN (Notifications)
// ==========================================

class NotificationService {
  constructor() {
    this.observers = [];
  }

  attach(observer) {
    if (!this.observers.includes(observer)) {
      this.observers.push(observer);
    }
  }

  detach(observer) {
    this.observers = this.observers.filter((obs) => obs !== observer);
  }

  notifyUser(observer, message) {
    if (this.observers.includes(observer)) {
      observer.update(message);
    }
  }
}

// ==========================================
// 2. USER SUBSYSTEM & FACTORY PATTERN
// ==========================================

// Base Abstract User class
class User {
  constructor(userId, name) {
    if (this.constructor === User) {
      throw new Error("Abstract class 'User' cannot be instantiated directly.");
    }
    this._userId = userId;
    this._name = name;
  }

  get userId() {
    return this._userId;
  }

  get name() {
    return this._name;
  }

  // Abstract Method
  getMaxBorrowLimit() {
    throw new Error("Method 'getMaxBorrowLimit()' must be implemented.");
  }

  // Observer interface implementation
  update(message) {
    console.log(` [NOTIFICATION for ${this._name} (${this.constructor.name})]: ${message}`);
  }
}

class Student extends User {
  getMaxBorrowLimit() {
    return 3;
  }
}

class Teacher extends User {
  getMaxBorrowLimit() {
    return 10;
  }
}

class UserFactory {
  static createUser(userType, userId, name) {
    switch (userType.toLowerCase()) {
      case 'student':
        return new Student(userId, name);
      case 'teacher':
        return new Teacher(userId, name);
      default:
        throw new Error(`Unknown user type: ${userType}`);
    }
  }
}

// ==========================================
// 3. BOOK SUBSYSTEM
// ==========================================

class Book {
  constructor(isbn, title, author) {
    this._isbn = isbn;
    this._title = title;
    this._author = author;
    this._isAvailable = true;
  }

  get isbn() {
    return this._isbn;
  }

  get title() {
    return this._title;
  }

  get isAvailable() {
    return this._isAvailable;
  }

  set isAvailable(status) {
    this._isAvailable = status;
  }

  toString() {
    const status = this._isAvailable ? "Available" : "Borrowed";
    return `'${this._title}' by ${this._author} [ISBN: ${this._isbn}] - ${status}`;
  }
}

// ==========================================
// 4. BORROW TRANSACTION SUBSYSTEM
// ==========================================

class BorrowTransaction {
  constructor(transactionId, user, book, durationDays = 14) {
    this.transactionId = transactionId;
    this.user = user;
    this.book = book;
    this.issueDate = new Date();
    
    this.dueDate = new Date();
    this.dueDate.setDate(this.issueDate.getDate() + durationDays);
    
    this.returned = false;
  }

  isOverdue() {
    return !this.returned && new Date() > this.dueDate;
  }
}

// ==========================================
// 5. SINGLETON MAIN SYSTEM (LibrarySystem)
// ==========================================

class LibrarySystem {
  constructor() {
    if (LibrarySystem.instance) {
      return LibrarySystem.instance;
    }

    this.books = [];
    this.users = [];
    this.transactions = [];
    this.notifier = new NotificationService();
    this._transactionCounter = 1000;

    LibrarySystem.instance = this;
  }

  // --- System Methods ---

  registerUser(user) {
    this.users.push(user);
    this.notifier.attach(user);
    console.log(`Registered user: ${user.name} (${user.constructor.name})`);
  }

  addBook(book) {
    this.books.push(book);
    console.log(`Added book: ${book.title}`);
  }

  borrowBook(userId, isbn) {
    const user = this.users.find((u) => u.userId === userId);
    const book = this.books.find((b) => b.isbn === isbn);

    if (!user) {
      console.log(`Error: User with ID ${userId} not found.`);
      return null;
    }
    if (!book) {
      console.log(`Error: Book with ISBN ${isbn} not found.`);
      return null;
    }

    // Check borrow limit
    const activeBorrowCount = this.transactions.filter(
      (t) => t.user.userId === userId && !t.returned
    ).length;

    if (activeBorrowCount >= user.getMaxBorrowLimit()) {
      console.log(`Borrow failed: ${user.name} has reached the limit of ${user.getMaxBorrowLimit()} books.`);
      return null;
    }

    if (!book.isAvailable) {
      console.log(`Borrow failed: '${book.title}' is currently unavailable.`);
      return null;
    }

    // Process Borrowing
    book.isAvailable = false;
    this._transactionCounter++;
    const txnId = `TXN-${this._transactionCounter}`;

    const transaction = new BorrowTransaction(txnId, user, book);
    this.transactions.push(transaction);

    const dueDateStr = transaction.dueDate.toISOString().split('T')[0];
    console.log(`Success: ${user.name} borrowed '${book.title}' (Due: ${dueDateStr})`);
    return transaction;
  }

  returnBook(userId, isbn) {
    const transaction = this.transactions.find(
      (t) => t.user.userId === userId && t.book.isbn === isbn && !t.returned
    );

    if (!transaction) {
      console.log("Error: Active borrow transaction not found.");
      return;
    }

    transaction.returned = true;
    transaction.book.isAvailable = true;
    console.log(`Success: ${transaction.user.name} returned '${transaction.book.title}'`);
  }

  checkOverdueBooks(forceCheck = false) {
    console.log("\n--- Running Overdue Check ---");
    let foundOverdue = false;

    for (const t of this.transactions) {
      // forceCheck flag simulates overdue state easily
      if (!t.returned && (t.isOverdue() || forceCheck)) {
        foundOverdue = true;
        const dueDateStr = t.dueDate.toISOString().split('T')[0];
        const msg = `The book '${t.book.title}' was due on ${dueDateStr}. Please return it.`;
        this.notifier.notifyUser(t.user, msg);
      }
    }

    if (!foundOverdue) {
      console.log("No overdue books found.");
    }
  }

  displayBorrowedBooks(userId) {
    const user = this.users.find((u) => u.userId === userId);
    if (!user) {
      console.log("User not found.");
      return;
    }

    const activeTxns = this.transactions.filter(
      (t) => t.user.userId === userId && !t.returned
    );

    console.log(`\n--- Borrowed Books for ${user.name} ---`);
    if (activeTxns.length === 0) {
      console.log("No books currently borrowed.");
    } else {
      activeTxns.forEach((t) => {
        const dueDateStr = t.dueDate.toISOString().split('T')[0];
        console.log(`- ${t.book.title} (ISBN: ${t.book.isbn}) | Due: ${dueDateStr}`);
      });
    }
  }
}

// Ensure static instance property exists
LibrarySystem.instance = null;

// ==========================================
// DEMONSTRATION / EXECUTION
// ==========================================

// Initialize Singleton Instance
const library = new LibrarySystem();

console.log("--- Adding Users via Factory Pattern ---");
const student1 = UserFactory.createUser("student", "S001", "Alice");
const teacher1 = UserFactory.createUser("teacher", "T001", "Prof. Bob");

library.registerUser(student1);
library.registerUser(teacher1);

console.log("\n--- Adding Books ---");
const book1 = new Book("978-0132350884", "Clean Code", "Robert C. Martin");
const book2 = new Book("978-0201633610", "Design Patterns", "Erich Gamma et al.");

library.addBook(book1);
library.addBook(book2);

console.log("\n--- Borrowing Books ---");
library.borrowBook("S001", "978-0132350884");
library.borrowBook("T001", "978-0201633610");

// Display borrowed books
library.displayBorrowedBooks("S001");

console.log("\n--- Simulating Overdue Notification (Observer Pattern) ---");
// Using the simulation flag to trigger notifications
library.checkOverdueBooks(true);

console.log("\n--- Returning Books ---");
library.returnBook("S001", "978-0132350884");
library.displayBorrowedBooks("S001");
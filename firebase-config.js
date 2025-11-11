// Firebase configuration
// Replace with your own Firebase config after creating a project
const firebaseConfig = {
  apiKey: "AIzaSyC9kcX_MnBPNAm66z7Z-RnX7v1bASJCuwI",
  authDomain: "ammar080.firebaseapp.com",
  projectId: "ammar080",
  storageBucket: "ammar080.firebasestorage.app",
  messagingSenderId: "445180355575",
  appId: "1:445180355575:web:e5a4cb1fd787fd0d6c44f2",
  measurementId: "G-G5W4ZT4YD8"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Get a reference to the Firestore database
const db = firebase.firestore();

// Collection reference for checklist items
const checklistCollection = db.collection('checklist');

// Store the current snapshot listener
let currentSnapshotListener = null;

// Define an empty pendingChanges set for compatibility with existing code
let pendingChanges = new Set();

// Function to save a checklist item
async function saveChecklistItem(itemId, isChecked) {
  try {
    const docRef = checklistCollection.doc(itemId);
    await docRef.set({
      isChecked: isChecked,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      id: itemId
    }, { merge: true });
    
    console.log('Checklist item saved to Firebase:', itemId, isChecked);
    return true;
  } catch (error) {
    console.error('Error saving checklist item:', error);
    throw error;
  }
}

// Function to save a grade
async function saveGrade(itemId, gradeText, gradeNumber) {
  try {
    console.log('Preparing to save grade:', { itemId, gradeText, gradeNumber });
    
    const docRef = checklistCollection.doc(itemId);
    
    // Convert gradeNumber to number if it's a string and not empty
    let numericGrade = null;
    if (gradeNumber !== null && gradeNumber !== undefined && gradeNumber !== '') {
      numericGrade = parseInt(gradeNumber);
      
      // Validate grade number
      if (isNaN(numericGrade) || numericGrade < 1 || numericGrade > 9) {
        console.error('Invalid grade number:', gradeNumber);
        throw new Error('Grade must be between 1 and 9');
      }
    }
    
    // Prepare the data to save
    const data = {
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      id: itemId
    };
    
    // Add grade text - explicitly set to empty string if not provided
    data.gradeText = gradeText || '';
    
    // Add grade number - use null if not provided to clear any existing value
    data.gradeNumber = numericGrade;
    
    // Log the data object before saving
    console.log('Data object to be saved:', data);
    
    // Save to Firebase with merge option
    await docRef.set(data, { merge: true });
    
    console.log('Grade saved successfully to Firebase:', itemId, data);
    return true;
  } catch (error) {
    console.error('Error saving grade:', error);
    throw error;
  }
}

// Function to load all checklist items
async function loadChecklistItems() {
  try {
    // Initialize data structures
    const completedPapers = {};
    const paperGrades = {};
    
    // Get all documents from the checklist collection
    const snapshot = await checklistCollection.get();
    
    // Process each document
    snapshot.forEach(doc => {
      const data = doc.data();
      const itemId = doc.id;
      
      // Store checkbox data
      if (typeof data.isChecked === 'boolean') {
        completedPapers[itemId] = data.isChecked;
      }
      
      // Store grade data
      if (data.gradeText || data.gradeNumber !== undefined) {
        // Store text grade if available
        if (data.gradeText) {
          paperGrades[`${itemId}-grade`] = data.gradeText;
        }
        
        // Store number grade if available
        if (data.gradeNumber !== undefined) {
          paperGrades[`${itemId}-number`] = data.gradeNumber;
        }
      }
    });
    
    // Set up realtime listener for updates
    if (currentSnapshotListener) {
      currentSnapshotListener();  // Unsubscribe from previous listener if exists
    }
    
    currentSnapshotListener = checklistCollection.onSnapshot((snapshot) => {
      snapshot.docChanges().forEach((change) => {
        const data = change.doc.data();
        const itemId = change.doc.id;
        
        if (change.type === 'modified' || change.type === 'added') {
          // Update checkboxes
          if (typeof data.isChecked === 'boolean') {
            const checkboxes = document.querySelectorAll(`input[data-id="${itemId}"]`);
            checkboxes.forEach(checkbox => {
              checkbox.checked = data.isChecked;
              const listItem = checkbox.closest('li');
              if (listItem) {
                if (data.isChecked) {
                  listItem.classList.add('completed-paper');
                } else {
                  listItem.classList.remove('completed-paper');
                }
              }
            });
          }

          // Update grade inputs if they exist
          if (data.gradeText || data.gradeNumber !== undefined) {
            const gradeTextInput = document.querySelector(`input[data-id="${itemId}-grade"]`);
            const gradeNumberInput = document.querySelector(`input[data-id="${itemId}-number"]`);
            
            if (gradeTextInput && data.gradeText !== undefined) {
              gradeTextInput.value = data.gradeText;
            }
            
            if (gradeNumberInput && data.gradeNumber !== undefined) {
              gradeNumberInput.value = data.gradeNumber;
            }
          }

          // Add logging in the real-time listener to track updates
          console.log('Real-time update received:', { itemId, data });

          // Log the updated values for checkboxes and grades
          console.log('Updated checkbox:', { itemId, isChecked: data.isChecked });
          console.log('Updated grade inputs:', { itemId, gradeText: data.gradeText, gradeNumber: data.gradeNumber });
        }
      });
    }, (error) => {
      console.error('Error in real-time updates:', error);
    });
    
    // Apply loaded grades to inputs
    for (const [inputId, value] of Object.entries(paperGrades)) {
      const input = document.querySelector(`input[data-id="${inputId}"]`);
      if (input) input.value = value;
    }
    
    console.log('Loaded data:', { completedPapers, paperGrades });
    return { completedPapers, paperGrades };
  } catch (error) {
    console.error('Error loading checklist items:', error);
    return { completedPapers: {}, paperGrades: {} };
  }
}

// Function to clear all data from Firebase
async function clearAllData() {
  try {
    // Get all documents in the collection
    const snapshot = await checklistCollection.get();
    
    // Delete each document
    const batch = db.batch();
    snapshot.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    // Commit the batch delete
    await batch.commit();
    
    console.log('All data cleared from Firebase');
    return true;
  } catch (error) {
    console.error('Error clearing data:', error);
    throw error;
  }
}

// Clean up function to remove listener when needed
function cleanupFirebase() {
  if (currentSnapshotListener) {
    currentSnapshotListener();
    currentSnapshotListener = null;
  }
}

// Completely revise the saveAllChanges function to only check and save data when button is pressed
async function saveAllChanges() {
  try {
    // Create a batch
    const batch = db.batch();
    
    // Get all checkboxes and add them to the batch
    const checkboxes = document.querySelectorAll('.paper-checkbox');
    for (const checkbox of checkboxes) {
      const itemId = checkbox.dataset.id;
      if (itemId) {
        const docRef = checklistCollection.doc(itemId);
        batch.set(docRef, {
          isChecked: checkbox.checked,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          id: itemId
        }, { merge: true });
      }
    }

    // Get all grade inputs and add them to the batch
    const gradeTextInputs = document.querySelectorAll('input[data-id$="-grade"]');
    
    for (const input of gradeTextInputs) {
      const itemId = input.dataset.id.replace(/-grade$/, '');
      const gradeText = input.value.trim();
      const gradeNumberInput = document.querySelector(`input[data-id="${itemId}-number"]`);
      const gradeNumber = gradeNumberInput ? gradeNumberInput.value.trim() : '';
      
      // Validate grade number if present
      if (gradeNumber) {
        const numericGrade = parseInt(gradeNumber);
        if (isNaN(numericGrade) || numericGrade < 1 || numericGrade > 9) {
          alert(`Grade must be between 1 and 9 for item ${itemId}`);
          return;
        }
      }
      
      // Add grade to batch
      const docRef = checklistCollection.doc(itemId);
      batch.set(docRef, {
        gradeText: gradeText || '',
        gradeNumber: gradeNumber ? parseInt(gradeNumber) : null,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        id: itemId
      }, { merge: true });
    }

    // Commit the batch
    await batch.commit();
    console.log('All changes saved successfully in batch');

    return true;
  } catch (error) {
    console.error('Error saving all changes:', error);
    throw error;
  }
}

// Remove real-time listeners to stop automatic updates
if (currentSnapshotListener) {
  currentSnapshotListener();  // Unsubscribe from the listener
  currentSnapshotListener = null;
}

// The save button click handler is already set up in the renderSchedule function in index.html 
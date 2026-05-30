import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBhTfa32_Yx8bv78TtkBh58SrY8Dl2KIEw",
  authDomain: "socio3-3c5a3.firebaseapp.com",
  projectId: "socio3-3c5a3",
  storageBucket: "socio3-3c5a3.firebasestorage.app",
  messagingSenderId: "668848911595",
  appId: "1:668848911595:web:628bfde51632c32c68faae"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const run = async () => {
  const querySnapshot = await getDocs(collection(db, "users"));
  console.log("=== FIRESTORE USERS ===");
  console.log("Total users:", querySnapshot.size);
  querySnapshot.forEach((doc) => {
    console.log(doc.id, "=>", JSON.stringify(doc.data(), null, 2));
  });
};

run().catch(console.error);

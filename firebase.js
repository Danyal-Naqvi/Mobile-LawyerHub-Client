import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyDikX0lBLtUxtRUi5Qqy_TVeOslQEf-mnI",
  authDomain: "studentportal-f35cf.firebaseapp.com",
  projectId: "studentportal-f35cf",
  storageBucket: "studentportal-f35cf.appspot.com",
  messagingSenderId: "780722494929",
  appId: "1:780722494929:web:6b8bed1ae5af41027f14f0",
  measurementId: "G-HLRVPW3VY4"
};

// Initialize Firebase App (singleton)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth with React Native persistence
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firestore
const db = getFirestore(app);

export { app, auth, db };

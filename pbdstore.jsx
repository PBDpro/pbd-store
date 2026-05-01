import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, updateDoc, doc, onSnapshot, 
  serverTimestamp, query, orderBy, deleteDoc, where, writeBatch, getDoc, setDoc 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  Package, ShoppingCart, ArrowRightLeft, FileText, Check, 
  CheckCircle, XCircle, Clock, User, LayoutDashboard, 
  LogOut, Plus, Search, AlertTriangle, ClipboardList, Box,
  ChevronRight, Archive, HelpCircle, Users, Lock, LogIn, Shield,
  ArrowDownCircle, ArrowUpCircle, ScanBarcode, Trash2, Save, List,
  Printer, BarChart3, Filter, MapPin, Flag, FileSpreadsheet, X, Calendar,
  Image as ImageIcon, Upload, Truck, ClipboardCheck, Store, Calculator, Settings,
  Menu, Download, FileUp, Eye, ChevronDown, Bell, Smartphone, MessageSquare, Code,
  Shuffle, FileDown, CheckSquare, AlertCircle, ShoppingBag, CreditCard, DollarSign,
  Monitor, Recycle, RefreshCw, History, CalendarDays, Eraser, MoveRight, Edit,
  MessageCircle, Ban, Layers
} from 'lucide-react';

// --- Configuration ---
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {
  apiKey: "AIzaSyB4qK4ks_9SUTn9CRn7BlcanL7Uje9inN4",
  authDomain: "pbd-store-a03df.firebaseapp.com",
  projectId: "pbd-store-a03df",
  storageBucket: "pbd-store-a03df.firebasestorage.app",
  messagingSenderId: "647054703544",
  appId: "1:647054703544:web:3036d89d9cf565c34bad4d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// --- Constants ---
const ROLES = {
  REQUESTER: { id: 'requester', label: 'พนักงานสาขา (ผู้รับ)', icon: User },
  APPROVER: { id: 'approver', label: 'หัวหน้างาน (ผู้อนุมัติ)', icon: CheckCircle },
  STOREKEEPER: { id: 'storekeeper', label: 'คลังสินค้าใหญ่ (HQ)', icon: Package },
};

const STATUS = {
  PENDING: { label: 'รออนุมัติ', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  APPROVED: { label: 'อนุมัติแล้ว', color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
  REJECTED: { label: 'ไม่อนุมัติ', color: 'bg-red-100 text-red-800', icon: XCircle },
  ISSUED: { label: 'จ่ายของแล้ว', color: 'bg-green-100 text-green-800', icon: LogOut },
  COMPLETED: { label: 'ทำรายการสำเร็จ', color: 'bg-gray-100 text-gray-800', icon: CheckCircle },
  RETURNED: { label: 'คืนของแล้ว', color: 'bg-gray-100 text-gray-800', icon: ArrowRightLeft },
};

const TRANSFER_STATUS = {
    WAITING_APPROVAL: { label: 'รอ HQ อนุมัติ', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
    IN_TRANSIT: { label: 'กำลังจัดส่ง', color: 'bg-blue-100 text-blue-800', icon: Truck },
    RECEIVED: { label: 'ได้รับแล้ว (ครบถ้วน)', color: 'bg-green-100 text-green-800', icon: CheckCircle },
    DISCREPANCY: { label: 'ได้รับแล้ว (ไม่ตรง)', color: 'bg-red-100 text-red-800', icon: AlertTriangle },
    REJECTED: { label: 'ไม่อนุมัติ', color: 'bg-red-100 text-red-800', icon: XCircle },
    CANCELLED: { label: 'ยกเลิกรายการ', color: 'bg-slate-100 text-slate-800', icon: Ban }, 
};

// --- Helper Functions ---
const groupByCategory = (items) => items.reduce((acc, item) => { const cat = item.category || 'อื่นๆ'; if (!acc[cat]) acc[cat] = []; acc[cat].push(item); return acc; }, {});
const groupByTeam = (items) => items.reduce((acc, item) => { const team = item.requesterTeam || 'ไม่ระบุทีม'; if (!acc[team]) acc[team] = []; acc[team].push(item); return acc; }, {});
const exportToCSV = (data, fileName) => {
    if (!data || data.length === 0) return;
    const BOM = "\uFEFF";
    const headers = Object.keys(data[0]);
    const csvContent = BOM + headers.join(",") + "\n" + data.map(row => headers.map(header => { let val = row[header] === null || row[header] === undefined ? "" : row[header]; val = String(val).replace(/"/g, '""'); return `"${val}"`; }).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) { const url = URL.createObjectURL(blob); link.setAttribute("href", url); link.setAttribute("download", fileName + ".csv"); link.style.visibility = 'hidden'; document.body.appendChild(link); link.click(); document.body.removeChild(link); }
};

// --- External Toast System (Prevent Re-render) ---
export const triggerToast = (msg, type = 'success') => {
    window.dispatchEvent(new CustomEvent('pbd-toast', { detail: { msg, type } }));
};

const ToastContainer = () => {
    const [toasts, setToasts] = useState([]);
    useEffect(() => {
        const handler = (e) => {
            const id = Date.now() + Math.random();
            setToasts(prev => [...prev, { id, ...e.detail }]);
            setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
        };
        window.addEventListener('pbd-toast', handler);
        return () => window.removeEventListener('pbd-toast', handler);
    }, []);
    return (
        <div className="fixed top-4 right-4 z-[9999] space-y-2 pointer-events-none">
            {toasts.map(n => (
                <div key={n.id} className={`pointer-events-auto px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium animate-in slide-in-from-right fade-in flex items-center gap-2 ${n.type === 'error' ? 'bg-red-500' : n.type === 'warning' ? 'bg-yellow-500' : 'bg-slate-800'}`}>
                    {n.type === 'error' ? <XCircle size={16}/> : <CheckCircle size={16}/>} {n.msg}
                </div>
            ))}
        </div>
    );
};

// --- Main Component ---
export default function App() {
  const [user, setUser] = useState(null);
  const [loggedInUser, setLoggedInUser] = useState(null);
  
  // System Mode: 'landing', 'inventory', 'pos'
  const [systemMode, setSystemMode] = useState('landing'); 
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // UI State
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // Data States
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [dbUsers, setDbUsers] = useState([]);
  const [posSales, setPosSales] = useState([]);
  const [systemConfig, setSystemConfig] = useState({});
  const [isLogoUploading, setIsLogoUploading] = useState(false);

  // Lifted State
  const [reqCart, setReqCart] = useState([]);
  const [reqType, setReqType] = useState('borrow');
  const [reqReason, setReqReason] = useState('');
  const [reqDate, setReqDate] = useState(new Date().toISOString().split('T')[0]);
  const [reqTeam, setReqTeam] = useState('');
  const [targetTeam, setTargetTeam] = useState(''); 
  const [selectedTransfer, setSelectedTransfer] = useState(null);

  const showNotification = triggerToast; // Use external system

  // --- Initialization ---
  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (activeTab === 'settings') {
      setIsSettingsOpen(true);
      setActiveTab('dashboard'); 
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'transfer_in' && activeTab !== 'inter_branch') {
        setSelectedTransfer(null);
    }
    if (activeTab === 'transfer_out' || activeTab === 'new_request' || activeTab === 'team_transfer') {
        setReqCart([]);
        setTargetTeam('');
    }
    setIsMobileMenuOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!user) return;
    try {
      const itemsRef = collection(db, 'artifacts', appId, 'public', 'data', 'inventory_items');
      const unsubItems = onSnapshot(itemsRef, (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setItems(data);
      });

      const transRef = collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions');
      const unsubTrans = onSnapshot(transRef, (snapshot) => {
        let data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
        setTransactions(data);
      });
      
      const transfersRef = collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers');
      const unsubTransfers = onSnapshot(transfersRef, (snapshot) => {
        let data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setTransfers(data);
      });

      const usersRef = collection(db, 'artifacts', appId, 'public', 'data', 'users');
      const unsubUsers = onSnapshot(usersRef, (snapshot) => {
        setDbUsers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      const settingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'system_settings');
      const unsubSettings = onSnapshot(settingsRef, (snapshot) => {
          setSystemConfig(snapshot.docs.find(d => d.id === 'config')?.data() || {});
      });

      const posRef = collection(db, 'artifacts', appId, 'public', 'data', 'pos_sales');
      const unsubPos = onSnapshot(posRef, (snapshot) => {
          let data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
          setPosSales(data);
      });

      return () => { unsubItems(); unsubTrans(); unsubUsers(); unsubTransfers(); unsubSettings(); unsubPos(); };
    } catch (e) { console.error("Setup listeners error:", e); }
  }, [user]);

  // --- LINE Notification Logic (Simulated for Browser) ---
  const sendLineFlexMessage = async (targetBranch, transferItems) => {
      const accessToken = systemConfig.lineAccessToken;
      if (!accessToken) return;

      const targetUsers = dbUsers.filter(u => u.branch === targetBranch && u.lineUserId);

      if (targetUsers.length === 0) {
          console.log(`No LINE users found for branch: ${targetBranch}`);
          return;
      }

      const totalQty = transferItems.reduce((acc, i) => acc + (parseInt(i.quantity)||0), 0);
      const flexMessage = {
          type: "flex",
          altText: `📦 มีรายการโอนสินค้าเข้า: ${targetBranch}`,
          contents: {
            type: "bubble",
            header: {
              type: "box",
              layout: "vertical",
              backgroundColor: "#E3F2FD",
              contents: [
                { type: "text", text: "📦 แจ้งเตือนสินค้าเข้า", weight: "bold", color: "#1E40AF", size: "sm" },
                { type: "text", text: "รายการโอนย้าย", weight: "bold", size: "xl", margin: "sm", color: "#1F2937" }
              ]
            },
            body: {
              type: "box",
              layout: "vertical",
              contents: [
                {
                  type: "box",
                  layout: "baseline",
                  margin: "md",
                  contents: [
                    { type: "text", text: "จากสาขา", color: "#9CA3AF", size: "sm", flex: 2 },
                    { type: "text", text: loggedInUser.branch, wrap: true, color: "#4B5563", size: "sm", flex: 4, weight: "bold" }
                  ]
                },
                {
                  type: "box",
                  layout: "baseline",
                  margin: "sm",
                  contents: [
                    { type: "text", text: "จำนวน", color: "#9CA3AF", size: "sm", flex: 2 },
                    { type: "text", text: `${totalQty} ชิ้น (${transferItems.length} รายการ)`, wrap: true, color: "#4B5563", size: "sm", flex: 4 }
                  ]
                },
                {
                  type: "box",
                  layout: "baseline",
                  margin: "sm",
                  contents: [
                    { type: "text", text: "วันที่", color: "#9CA3AF", size: "sm", flex: 2 },
                    { type: "text", text: new Date().toLocaleDateString('th-TH'), wrap: true, color: "#4B5563", size: "sm", flex: 4 }
                  ]
                }
              ]
            },
            footer: {
              type: "box",
              layout: "vertical",
              contents: [
                { type: "text", text: "กรุณาตรวจสอบในระบบ PBD Store", size: "xs", color: "#9CA3AF", align: "center" }
              ]
            }
          }
      };

      const toUserIds = targetUsers.map(u => u.lineUserId);
      
      try {
          // Simulation for Browser
          await new Promise(resolve => setTimeout(resolve, 800)); 
          console.log("SIMULATION: Sent LINE Flex Message");
          showNotification(`ระบบจำลองการส่ง LINE ถึง ${toUserIds.length} ท่าน (Browser Mode)`);
      } catch (error) {
          console.error("Failed to send LINE notification:", error);
      }
  };

  const handleLogin = (pin) => {
    if (dbUsers.length === 0 && pin === '0000') {
      setLoggedInUser({ id: 'temp-admin', name: 'Admin HQ', role: 'storekeeper', branch: 'HQ Main', team: 'Admin' });
      return;
    }
    const foundUser = dbUsers.find(u => u.pin === pin);
    if (foundUser) {
      setLoggedInUser(foundUser);
      setReqTeam(foundUser.team || '');
      if (systemMode === 'inventory') {
          setActiveTab(foundUser.role === 'requester' ? 'new_request' : 'dashboard');
      } else if (systemMode === 'pos') {
          setActiveTab('pos_terminal');
      }
    } else {
      showNotification('รหัส PIN ไม่ถูกต้อง', 'error');
    }
  };

  const handleLogout = () => {
    setLoggedInUser(null);
    setSystemMode('landing');
    setReqCart([]);
    setSelectedTransfer(null);
  };

  const handleTransferClick = (transfer) => {
    const isStorekeeper = loggedInUser.role === 'storekeeper';
    const isMyBranch = transfer.toBranch === loggedInUser.branch;
    if (isStorekeeper || isMyBranch) {
        setSelectedTransfer(transfer);
        setActiveTab('transfer_in');
    } else {
        showNotification(`รายการนี้สำหรับสาขา ${transfer.toBranch} คุณไม่มีสิทธิ์รับ`, 'error');
    }
  };

  const handleCancelTransfer = (transfer) => {
      setConfirmDialog({
          isOpen: true,
          title: 'ยืนยันยกเลิกการส่งของ',
          message: `คุณต้องการยกเลิกใบส่งของไป ${transfer.toBranch} ใช่หรือไม่? รายการนี้จะถูกยกเลิก และสต็อกจะถูกคืนกลับคลัง HQ`,
          onConfirm: async () => {
              try {
                  const batch = writeBatch(db);
                  
                  const transferRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers', transfer.id);
                  batch.update(transferRef, {
                      status: 'CANCELLED',
                      cancelledAt: serverTimestamp(),
                      cancelledBy: loggedInUser.id
                  });

                  if (transfer.type === 'normal') {
                      transfer.items.forEach(tItem => {
                          const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_items', tItem.id);
                          const currentItem = items.find(i => i.id === tItem.id);
                          if (currentItem) {
                              const newStock = parseInt(currentItem.stock || 0) + parseInt(tItem.quantity || 0);
                              batch.update(itemRef, { stock: newStock });
                          }
                      });
                  }

                  await batch.commit();
                  showNotification('ยกเลิกรายการและคืนสต็อกสำเร็จ');
              } catch (error) {
                  showNotification('เกิดข้อผิดพลาดในการยกเลิก', 'error');
              }
          }
      });
  };

  const handleUpsertItem = async (data) => {
      const ref = collection(db, 'artifacts', appId, 'public', 'data', 'inventory_items');
      if(data.id) await updateDoc(doc(ref, data.id), data);
      else await addDoc(ref, {...data, createdAt: serverTimestamp(), secondHandStock: 0}); 
      showNotification('บันทึกสำเร็จ');
  }

  const handleDeleteItem = (id) => {
      setConfirmDialog({
        isOpen: true,
        title: 'ยืนยันการลบสินค้า',
        message: 'คุณต้องการลบสินค้านี้ออกจากคลังสินค้าใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้',
        onConfirm: async () => {
             try {
                await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory_items', id));
                showNotification('ลบสินค้าเรียบร้อยแล้ว');
            } catch (error) {
                showNotification('ไม่สามารถลบได้: ' + error.message, 'error');
            }
        }
      });
  }

  const handleUpsertUser = async (data) => {
      const ref = collection(db, 'artifacts', appId, 'public', 'data', 'users');
      if(data.id) await updateDoc(doc(ref, data.id), data);
      else await addDoc(ref, {...data, createdAt: serverTimestamp()});
      showNotification('บันทึกสำเร็จ');
  }

  const handleDeleteUser = (id) => {
      setConfirmDialog({
        isOpen: true,
        title: 'ยืนยันการลบผู้ใช้งาน',
        message: 'คุณต้องการลบผู้ใช้งานรายนี้ใช่หรือไม่?',
        onConfirm: async () => {
            try {
                await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', id));
                showNotification('ลบผู้ใช้งานเรียบร้อยแล้ว');
            } catch (error) {
                showNotification('ไม่สามารถลบได้: ' + error.message, 'error');
            }
        }
      });
  }

  const handleConfirmAction = () => {
    if (confirmDialog.onConfirm) confirmDialog.onConfirm();
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };

  const handleBatchRequest = async (cartItems, type, reason, date, team, targetTeam = null) => {
    try {
        const ref = collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions');
        const promises = cartItems.map(item => {
            const safeUnit = item.unit || item.itemUnit || 'ชิ้น';
            return addDoc(ref, {
                itemId: item.id, 
                quantity: item.quantity, 
                itemName: item.name, 
                itemSku: item.sku, 
                itemUnit: safeUnit,
                type, 
                reason, 
                transactionDate: date, 
                requesterId: loggedInUser.id, 
                requesterName: loggedInUser.name, 
                requesterBranch: loggedInUser.branch || '-', 
                requesterTeam: team || '-', 
                targetTeam: targetTeam, 
                status: 'PENDING',
                timestamp: serverTimestamp(), 
                history: [{ status: 'PENDING', by: loggedInUser.name, at: new Date().toISOString() }]
            });
        });
        await Promise.all(promises);
        showNotification('บันทึกคำขอสำเร็จ (รออนุมัติ)'); setReqCart([]); setActiveTab('my_requests');
    } catch (error) {
        showNotification('เกิดข้อผิดพลาดในการบันทึก: ' + error.message, 'error');
    }
  };

  const handleApproval = async (transId, isApproved, transactionData) => {
      try {
        const batch = writeBatch(db);
        const transRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions', transId);

        if (!isApproved) {
             batch.update(transRef, { status: 'REJECTED', approvedAt: serverTimestamp() });
             await batch.commit();
             return;
        }

        if (transactionData.type === 'team_transfer_request') {
             batch.update(transRef, { status: 'COMPLETED', approvedAt: serverTimestamp() });
             const outRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
             batch.set(outRef, {
                 itemId: transactionData.itemId, itemName: transactionData.itemName, itemSku: transactionData.itemSku, itemUnit: transactionData.itemUnit || 'ชิ้น',
                 quantity: transactionData.quantity,
                 type: 'transfer_team_out', status: 'COMPLETED',
                 requesterId: transactionData.requesterId, requesterName: transactionData.requesterName,
                 requesterBranch: transactionData.requesterBranch, requesterTeam: transactionData.requesterTeam,
                 reason: `โอนออกไปทีม: ${transactionData.targetTeam}`,
                 transactionDate: transactionData.transactionDate, timestamp: serverTimestamp()
             });
             const inRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
             batch.set(inRef, {
                 itemId: transactionData.itemId, itemName: transactionData.itemName, itemSku: transactionData.itemSku, itemUnit: transactionData.itemUnit || 'ชิ้น',
                 quantity: transactionData.quantity,
                 type: 'transfer_team_in', status: 'COMPLETED',
                 requesterId: transactionData.requesterId, requesterName: transactionData.requesterName,
                 requesterBranch: transactionData.requesterBranch, requesterTeam: transactionData.targetTeam,
                 reason: `รับโอนจากทีม: ${transactionData.requesterTeam}`,
                 transactionDate: transactionData.transactionDate, timestamp: serverTimestamp()
             });
        } 
        else if (transactionData.type === 'borrow') {
             batch.update(transRef, { status: 'ISSUED', approvedAt: serverTimestamp() });
        }
        else if (transactionData.type === 'return') {
             batch.update(transRef, { status: 'RETURNED', approvedAt: serverTimestamp() });
        }
        else {
             batch.update(transRef, { status: 'APPROVED', approvedAt: serverTimestamp() });
        }

        await batch.commit();
        showNotification('อนุมัติและทำรายการเรียบร้อย');
      } catch (error) {
          showNotification('เกิดข้อผิดพลาดในการอนุมัติ', 'error');
      }
  }

  const handleProcessTransaction = async (trans) => {
      if(trans.type === 'borrow') {
          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions', trans.id), { status: 'ISSUED' });
      } else {
          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions', trans.id), { status: 'COMPLETED' });
      }
      showNotification('ยืนยันรายการเรียบร้อย');
  }

  const handleReturnLoop = async (trans) => {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions', trans.id), { status: 'RETURNED' });
      showNotification('รับคืนเรียบร้อย');
  }

  const handleCreateTransfer = async (destinationBranch, transferItems, type = 'normal') => {
      if (!destinationBranch || transferItems.length === 0) return showNotification('ระบุข้อมูลให้ครบ', 'error');
      
      const isInterBranch = type === 'inter_branch';
      const initialStatus = isInterBranch ? 'WAITING_APPROVAL' : 'IN_TRANSIT';

      try {
          const batch = writeBatch(db);
          const transferRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers'));
          
          batch.set(transferRef, {
              fromBranch: isInterBranch ? loggedInUser.branch : 'HQ Main',
              toBranch: destinationBranch,
              items: transferItems.map(i => ({...i, unit: i.unit || 'ชิ้น'})), 
              status: initialStatus,
              type: type,
              senderId: loggedInUser.id,
              senderName: loggedInUser.name,
              createdAt: serverTimestamp(),
              totalItems: transferItems.length,
              totalQuantity: transferItems.reduce((acc, i) => acc + i.quantity, 0)
          });

          if (!isInterBranch) {
              transferItems.forEach(tItem => {
                  const itemRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_items', tItem.id);
                  const currentItem = items.find(i => i.id === tItem.id);
                  if (currentItem) {
                      const newStock = Math.max(0, parseInt(currentItem.stock) - parseInt(tItem.quantity));
                      batch.update(itemRef, { stock: newStock });
                  }
              });
          }
          
          await batch.commit();
          showNotification(isInterBranch ? 'สร้างคำขอโอนย้ายแล้ว (รออนุมัติ)' : 'สร้างรายการโอนและตัดสต็อก HQ แล้ว');
          
          if (isInterBranch || type === 'normal') {
              sendLineFlexMessage(destinationBranch, transferItems);
          }

          setReqCart([]);
      } catch (e) {
          showNotification('เกิดข้อผิดพลาดในการโอน', 'error');
      }
  };

  const handleApproveInterBranch = async (transfer) => {
      try {
          const transferRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers', transfer.id);
          await updateDoc(transferRef, {
              status: 'IN_TRANSIT',
              approvedBy: loggedInUser.id,
              approvedAt: serverTimestamp()
          });
          sendLineFlexMessage(transfer.toBranch, transfer.items);
          showNotification('อนุมัติการโอนแล้ว (อยู่ในระหว่างจัดส่ง)');
      } catch(e) { showNotification('เกิดข้อผิดพลาด', 'error'); }
  };

  const handleRejectInterBranch = async (transfer) => {
      try {
          const transferRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers', transfer.id);
          await updateDoc(transferRef, {
              status: 'REJECTED',
              rejectedBy: loggedInUser.id,
              rejectedAt: serverTimestamp()
          });
          showNotification('ไม่อนุมัติการโอน');
      } catch(e) { showNotification('เกิดข้อผิดพลาด', 'error'); }
  };

  const handleReceiveTransfer = async (transferId, reconciledItems) => {
      try {
          const transferRef = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transfers', transferId);
          const hasDiscrepancy = reconciledItems.some(i => i.quantity !== i.scannedQty);
          const status = hasDiscrepancy ? 'DISCREPANCY' : 'RECEIVED';

          await updateDoc(transferRef, {
              status: status,
              items: reconciledItems, 
              receiverId: loggedInUser.id,
              receiverName: loggedInUser.name,
              receivedAt: serverTimestamp()
          });
          
          showNotification(`รับสินค้าเข้าคลังแล้ว (${status === 'DISCREPANCY' ? 'มียอดไม่ตรง' : 'ครบถ้วน'})`, status === 'DISCREPANCY' ? 'warning' : 'success');
          setSelectedTransfer(null); 
      } catch (e) { showNotification('เกิดข้อผิดพลาด', 'error'); }
  };

  const handleSettingsSave = async (e) => {
      e.preventDefault();
      const form = e.target;
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'system_settings', 'config'), {
            lineAccessToken: form.lineAccessToken.value.trim(),
            lineTargetId: form.lineTargetId?.value?.trim() || '',
            updatedAt: serverTimestamp(),
            updatedBy: loggedInUser.id
        }, { merge: true });
        showNotification('บันทึกการตั้งค่าแล้ว');
        setIsSettingsOpen(false);
      } catch(err) {
        showNotification('บันทึกไม่สำเร็จ', 'error');
      }
  };

  const handleLogoUpload = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setIsLogoUploading(true);
      try {
          const storageRef = ref(storage, `artifacts/${appId}/public/system/logo_${Date.now()}`);
          const snapshot = await uploadBytes(storageRef, file);
          const url = await getDownloadURL(snapshot.ref);
          await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'system_settings', 'config'), { logoUrl: url }, { merge: true });
          showNotification('อัปโหลดโลโก้สำเร็จ');
      } catch (error) {
          showNotification('อัปโหลดโลโก้ไม่สำเร็จ', 'error');
      } finally {
          setIsLogoUploading(false);
      }
  };

  // --- Shared Logic ---
  const getTeamStock = (branch, team) => {
      if (!branch || !team) return [];
      const stockMap = {};
      transactions.forEach(t => {
          if (t.requesterBranch === branch && t.requesterTeam === team) {
              if (!stockMap[t.itemId]) stockMap[t.itemId] = { id: t.itemId, name: t.itemName, sku: t.itemSku, price: t.itemPrice || 0, stock: 0 };
              
              if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) {
                  stockMap[t.itemId].stock += parseInt(t.quantity || 0);
              } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) {
                  stockMap[t.itemId].stock -= parseInt(t.quantity || 0);
              } else if (t.type === 'sale' && t.status === 'COMPLETED') { 
                  stockMap[t.itemId].stock -= parseInt(t.quantity || 0);
              } else if (t.type === 'sale_return' && t.status === 'COMPLETED') { 
                  stockMap[t.itemId].stock += parseInt(t.quantity || 0);
              } else if (t.type === 'transfer_team_in' && t.status === 'COMPLETED') {
                  stockMap[t.itemId].stock += parseInt(t.quantity || 0);
              } else if (t.type === 'transfer_team_out' && t.status === 'COMPLETED') {
                  stockMap[t.itemId].stock -= parseInt(t.quantity || 0);
              }
          }
      });
      return Object.values(stockMap).map(s => {
          const master = items.find(i => i.id === s.id);
          return { 
              ...s, 
              imageUrl: master?.imageUrl || null, 
              category: master?.category || null, 
              price: master?.price || 100,
              unit: master?.unit || s.unit || 'ชิ้น' 
          }; 
      }).filter(i => i.stock > 0);
  };

  // --- Views ---

  const LandingPageView = () => (
    <div className="min-h-screen bg-[#5A1827] flex flex-col items-center justify-center p-4">
        <div className="mb-10 text-center animate-in fade-in zoom-in duration-500">
            <div className="w-24 h-24 bg-[#5A1827] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-2xl p-4">
                {systemConfig.logoUrl ? <img src={systemConfig.logoUrl} className="w-full h-full object-contain"/> : <Box size={60} className="text-blue-600"/>}
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">PBD Enterprise System</h1>
            <p className="text-slate-400 mt-2">กรุณาเลือกระบบที่ต้องการใช้งาน หากยังไม่มี PINเข้าใช้ระบบ กรุณาติดต่อแอดมินประจำสาขาของท่าน</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl w-full">
            <button onClick={() => setSystemMode('inventory')} className="group bg-white hover:bg-blue-50 p-8 rounded-2xl shadow-xl transition-all border-b-8 border-slate-200 hover:border-blue-500 hover:-translate-y-1">
                <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Archive size={32} />
                </div>
                <h2 className="text-xl font-bold text-slate-800 mb-2">ระบบคลังสินค้า</h2>
                <p className="text-slate-500 text-sm">Inventory Management</p>
                <div className="mt-4 text-sm text-slate-400 flex flex-col gap-1 items-start">
                    <span className="flex items-center gap-2"><CheckCircle size={12}/> เบิก-จ่าย-คืน สินค้า</span>
                    <span className="flex items-center gap-2"><CheckCircle size={12}/> ตรวจสอบสต็อก HQ/สาขา</span>
                </div>
            </button>

            <button onClick={() => setSystemMode('pos')} className="group bg-white hover:bg-green-50 p-8 rounded-2xl shadow-xl transition-all border-b-8 border-slate-200 hover:border-green-500 hover:-translate-y-1">
                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Store size={32} />
                </div>
                <h2 className="text-xl font-bold text-slate-800 mb-2">ระบบตัดยอดขายประจำวัน (POS)</h2>
                <p className="text-slate-500 text-sm">Point of Sale</p>
                <div className="mt-4 text-sm text-slate-400 flex flex-col gap-1 items-start">
                    <span className="flex items-center gap-2"><CheckCircle size={12}/> ขายสินค้าจากสต็อกทีม</span>
                    <span className="flex items-center gap-2"><CheckCircle size={12}/> ออกใบเสร็จรับเงิน</span>
                </div>
            </button>
        </div>
        <div className="mt-12 text-slate-600 text-sm">PBD Enterprise System Version 4.1 </div>
    </div>
  );

 // --- POS View ---
  const POSView = () => {
    const [customer, setCustomer] = useState('');
    const [salesperson, setSalesperson] = useState(loggedInUser?.name || 'พนักงานขาย');
    const [cart, setCart] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [scanInput, setScanInput] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');
    const scanInputRef = useRef(null);

    const teamItems = useMemo(() => {
        return getTeamStock(loggedInUser.branch, loggedInUser.team);
    }, [transactions, items, loggedInUser]);

    const filteredItems = teamItems.filter(i => {
        const matchesSearch = i.name.toLowerCase().includes(searchTerm.toLowerCase()) || i.sku?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCat = activeCategory === 'All' || i.category === activeCategory;
        return matchesSearch && matchesCat;
    });

    const categories = ['All', ...new Set(teamItems.map(i => i.category || 'อื่นๆ'))];

    const addToCart = (item) => {
        setCart(prev => {
            const ex = prev.find(x => x.id === item.id);
            if (ex) {
                if (ex.qty >= item.stock) { showNotification('สินค้าหมดสต็อกทีม', 'error'); return prev; }
                return prev.map(x => x.id === item.id ? { ...x, qty: x.qty + 1 } : x);
            }
            return [...prev, { ...item, qty: 1, originalPrice: item.price }]; 
        });
    };

    const updateCartPrice = (id, newPrice) => {
        const price = parseFloat(newPrice);
        if (price < 0) return; 
        
        setCart(prev => prev.map(item => {
            if (item.id === id) {
                return { ...item, price: isNaN(price) ? 0 : price };
            }
            return item;
        }));
    };

    const handleScan = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault(); 
            const val = e.currentTarget.value.trim(); 
            if (!val) return;

            const scannedText = val.toLowerCase();
            const foundItem = teamItems.find(i => 
                (i.sku && i.sku.toString().toLowerCase().trim() === scannedText) || 
                (i.name && i.name.toString().toLowerCase().trim() === scannedText)
            );

            if (foundItem) {
                if (foundItem.stock > 0) {
                    addToCart(foundItem);
                    showNotification(`เพิ่ม ${foundItem.name} แล้ว`);
                    setScanInput(''); 
                } else {
                    showNotification(`สินค้า ${foundItem.name} หมดสต็อก`, 'error');
                    setScanInput('');
                }
            } else {
                showNotification('ไม่พบสินค้า หรือรหัสไม่ถูกต้อง', 'error');
                setScanInput('');
            }
        }
    };

    const updateCartQty = (id, delta) => {
        setCart(prev => prev.map(item => {
            if (item.id === id) {
                const newQty = Math.max(1, item.qty + delta);
                const stockItem = teamItems.find(i => i.id === id);
                if (newQty > stockItem.stock) { showNotification('เกินจำนวนในสต็อก', 'warning'); return item; }
                return { ...item, qty: newQty };
            }
            return item;
        }));
    };

    const removeCartItem = (id) => setCart(prev => prev.filter(x => x.id !== id));
    
    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

    const handleCheckout = async () => {
        if (!customer) return showNotification('ระบุชื่อลูกค้า', 'error');
        if (!salesperson) return showNotification('ระบุชื่อพนักงานขาย', 'error');
        if (cart.length === 0) return showNotification('ไม่มีสินค้าในตะกร้า', 'error');

        try {
            const batch = writeBatch(db);
            const timestamp = serverTimestamp();
            const saleId = `POS-${Date.now()}`;

            const sanitizedCart = cart.map(item => {
                const cleanItem = { ...item };
                Object.keys(cleanItem).forEach(key => {
                    if (cleanItem[key] === undefined) {
                        cleanItem[key] = null;
                    }
                });
                return cleanItem;
            });

            const posRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'pos_sales'));
            batch.set(posRef, {
                saleId, 
                customer: customer || 'Guest', 
                items: sanitizedCart, 
                totalAmount, 
                totalQty: cart.reduce((s, i) => s + i.qty, 0),
                sellerId: loggedInUser.id || null, 
                sellerName: salesperson || null, 
                sellerTeam: loggedInUser.team || null, 
                sellerBranch: loggedInUser.branch || null,
                createdAt: timestamp,
                status: 'COMPLETED'
            });

            sanitizedCart.forEach(item => {
                const invRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
                batch.set(invRef, {
                    itemId: item.id || null, 
                    itemName: item.name || null, 
                    itemSku: item.sku || null, 
                    quantity: item.qty || 0,
                    itemPrice: item.price || 0, 
                    type: 'sale', 
                    status: 'COMPLETED', 
                    reason: `ขายหน้าร้าน: ${customer} (โดย ${salesperson})`,
                    requesterId: loggedInUser.id || null, 
                    requesterName: salesperson || null, 
                    requesterBranch: loggedInUser.branch || null, 
                    requesterTeam: loggedInUser.team || null,
                    timestamp: timestamp, 
                    transactionDate: new Date().toISOString().split('T')[0]
                });
            });

            await batch.commit();
            showNotification('บันทึกการขายสำเร็จ');
            setCart([]); setCustomer('');
        } catch (e) {
            showNotification('เกิดข้อผิดพลาด: ' + e.message, 'error');
        }
    };

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-80px)] gap-4">
            <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
                <div className="p-4 border-b bg-slate-50 space-y-3">
                    <div className="flex justify-between items-center">
                        <h2 className="font-bold text-slate-700 flex items-center gap-2"><Store/> ขายสินค้า (ทีม: {loggedInUser.team})</h2>
                        <div className="text-sm text-slate-500 font-medium bg-slate-200 px-2 py-1 rounded">สาขา: {loggedInUser.branch}</div>
                    </div>
                    <div className="flex gap-2">
                         <div className="flex gap-2 items-center bg-white border-2 border-blue-100 p-2 rounded-lg focus-within:border-blue-400 transition-colors flex-1">
                            <ScanBarcode className="text-blue-500 shrink-0"/>
                            <input 
                                ref={scanInputRef}
                                autoFocus
                                className="flex-1 outline-none min-w-0" 
                                placeholder="ยิงบาร์โค้ดสินค้าที่นี่ (Enter)..." 
                                value={scanInput} 
                                onChange={e => setScanInput(e.target.value)}
                                onKeyDown={handleScan}
                            />
                        </div>
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-2.5 text-slate-400" size={18}/>
                            <input className="w-full pl-10 p-2 border rounded-lg bg-white" placeholder="หรือค้นหาด้วยชื่อ..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                        </div>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                        {categories.map(c => (
                            <button key={c} onClick={() => setActiveCategory(c)} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${activeCategory === c ? 'bg-blue-600 text-white shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                {c}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {filteredItems.map(item => (
                            <div key={item.id} onClick={() => addToCart(item)} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm hover:shadow-md cursor-pointer transition-all hover:border-blue-400 group relative">
                                <div className="aspect-square bg-slate-100 rounded-lg mb-3 overflow-hidden relative">
                                    {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-slate-300"><Package size={32}/></div>}
                                    <div className="absolute top-2 right-2 bg-slate-900/70 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
                                        สต็อก: {item.stock}
                                    </div>
                                </div>
                                <h3 className="font-bold text-slate-800 line-clamp-1 text-sm">{item.name}</h3>
                                <div className="flex justify-between items-end mt-1">
                                    <p className="text-xs text-slate-500">{item.sku}</p>
                                    <p className="font-bold text-green-600">฿{item.price.toLocaleString()}</p>
                                </div>
                                <div className="absolute inset-0 bg-blue-600/10 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl border-2 border-blue-500 pointer-events-none"></div>
                            </div>
                        ))}
                    </div>
                    {filteredItems.length === 0 && <div className="flex flex-col items-center justify-center h-64 text-slate-400"><ShoppingBag size={48} className="mb-2 opacity-20"/><p>ไม่พบสินค้าในสต็อกทีม</p></div>}
                </div>
            </div>

            <div className="w-full lg:w-96 bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col overflow-hidden min-h-0">
                <div className="p-4 bg-slate-800 text-white shadow-md">
                    <h3 className="font-bold flex items-center gap-2"><ShoppingCart size={20}/> รายการขาย</h3>
                </div>
                <div className="p-4 border-b bg-slate-50 space-y-3">
                    <div>
                        <label className="text-xs font-bold text-slate-500 mb-1 block">ชื่อลูกค้า / Customer</label>
                        <input className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 ring-blue-500 outline-none" placeholder="ระบุชื่อลูกค้า..." value={customer} onChange={e => setCustomer(e.target.value)} />
                    </div>
                    <div>
                         <label className="text-xs font-bold text-slate-500 mb-1 block">พนักงานขาย / Salesperson</label>
                         <input 
                             className="w-full p-2 border border-slate-300 rounded-lg outline-none focus:ring-2 ring-blue-500 bg-blue-50 text-blue-800 font-medium" 
                             placeholder="ชื่อพนักงานขาย..." 
                             value={salesperson} 
                             onChange={e => setSalesperson(e.target.value)} 
                          />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 scrollbar-thin scrollbar-thumb-slate-300">
                    {cart.map(item => (
                        <div key={item.id} className="flex gap-3 bg-white p-3 rounded-lg border border-slate-100 shadow-sm animate-in slide-in-from-right-5">
                            <div className="w-12 h-12 bg-slate-100 rounded-md overflow-hidden shrink-0">
                                {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center"><Package size={16} className="text-slate-300"/></div>}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="font-bold text-sm truncate">{item.name}</div>
                                <div className="text-xs text-slate-500">{item.sku}</div>
                                
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs text-slate-400">ราคา:</span>
                                    <input 
                                        type="number" 
                                        min="0"
                                        className="w-20 p-1 text-right border border-slate-300 rounded text-sm font-bold text-blue-600 focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={item.price}
                                        onChange={(e) => updateCartPrice(item.id, e.target.value)}
                                        onClick={(e) => e.target.select()} 
                                    />
                                </div>
                                <div className="text-xs text-green-600 font-bold text-right mt-1">
                                    รวม: ฿{(item.price * item.qty).toLocaleString()}
                                </div>
                            </div>

                            <div className="flex flex-col items-end gap-1">
                                <button onClick={() => removeCartItem(item.id)} className="text-red-400 hover:text-red-600"><X size={16}/></button>
                                <div className="flex items-center gap-1 bg-slate-100 rounded border mt-auto">
                                    <button onClick={() => updateCartQty(item.id, -1)} className="p-1 hover:bg-slate-200"><ChevronDown size={14}/></button>
                                    <span className="text-xs font-bold w-4 text-center">{item.qty}</span>
                                    <button onClick={() => updateCartQty(item.id, 1)} className="p-1 hover:bg-slate-200"><ChevronDown className="rotate-180" size={14}/></button>
                                </div>
                            </div>
                        </div>
                    ))}
                    {cart.length === 0 && <div className="text-center text-slate-300 py-10">ตะกร้าว่างเปล่า</div>}
                </div>
                <div className="p-4 bg-white border-t space-y-3 shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                    <div className="flex justify-between text-sm text-slate-700">
                        <span className="font-bold">จำนวนรายการ: {cart.length} รายการ</span>
                        <span className="font-bold">รวม: {cart.reduce((s,i) => s + i.qty, 0)} ชิ้น</span>
                    </div>
                    <div className="flex justify-between text-xl font-bold text-slate-800 border-t pt-2 border-slate-100">
                        <span>ยอดรวมเงิน</span>
                        <span className="text-blue-600">฿{totalAmount.toLocaleString()}</span>
                    </div>
                    <button onClick={handleCheckout} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 shadow-lg flex justify-center items-center gap-2"><CreditCard size={18}/> ชำระเงิน / บันทึกขาย</button>
                </div>
            </div>
        </div>
    );
  };

  const POSDashboard = () => {
      const [filterSeller, setFilterSeller] = useState('');
      const [startDate, setStartDate] = useState('');
      const [endDate, setEndDate] = useState('');
      const [editingSale, setEditingSale] = useState(null); 

      const filteredSales = useMemo(() => {
          let sales = posSales;
          sales = sales.filter(s => s.status !== 'VOID');
          if (loggedInUser.role !== 'storekeeper') {
              sales = sales.filter(s => s.sellerTeam === loggedInUser.team);
          }
          if (filterSeller) {
              sales = sales.filter(s => s.sellerName?.toLowerCase().includes(filterSeller.toLowerCase()));
          }
          if (startDate) {
              sales = sales.filter(s => {
                  const sDate = new Date(s.createdAt?.seconds * 1000).toISOString().split('T')[0];
                  return sDate >= startDate;
              });
          }
          if (endDate) {
              sales = sales.filter(s => {
                  const sDate = new Date(s.createdAt?.seconds * 1000).toISOString().split('T')[0];
                  return sDate <= endDate;
              });
          }
          return sales;
      }, [posSales, filterSeller, startDate, endDate, loggedInUser]);

      const totalRevenue = filteredSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
      const totalItemsSold = filteredSales.reduce((sum, s) => sum + (s.totalQty || 0), 0);

      const handleVoidSale = (sale) => {
          setConfirmDialog({
              isOpen: true,
              title: 'ยืนยันการยกเลิกบิล',
              message: `คุณต้องการยกเลิกบิลของ ${sale.customer} ใช่หรือไม่? รายการนี้จะถูกลบและคืนสต็อกเข้าทีม`,
              onConfirm: async () => {
                  try {
                      const batch = writeBatch(db);
                      
                      const saleRef = doc(db, 'artifacts', appId, 'public', 'data', 'pos_sales', sale.id);
                      batch.update(saleRef, { status: 'VOID', voidedAt: serverTimestamp(), voidedBy: loggedInUser.id });

                      sale.items.forEach(item => {
                          const transRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
                          batch.set(transRef, {
                              itemId: item.id || null, 
                              itemName: item.name || null, 
                              itemSku: item.sku || null, 
                              quantity: parseInt(item.qty || 0), 
                              type: 'sale_return', 
                              status: 'COMPLETED', 
                              reason: `ยกเลิกบิลขาย (Void): ${sale.customer}`,
                              requesterId: loggedInUser.id, 
                              requesterName: loggedInUser.name, 
                              requesterBranch: loggedInUser.branch, 
                              requesterTeam: loggedInUser.team,
                              timestamp: serverTimestamp(), 
                              transactionDate: new Date().toISOString().split('T')[0]
                          });
                      });

                      await batch.commit();
                      showNotification('ยกเลิกบิลและคืนสต็อกเรียบร้อย');
                      setEditingSale(null);
                  } catch (e) {
                      showNotification('เกิดข้อผิดพลาดในการยกเลิก: ' + e.message, 'error');
                  }
              }
          });
      };

      const handleUpdateSaleInfo = async (e) => {
          e.preventDefault();
          if(!editingSale) return;
          try {
              const saleRef = doc(db, 'artifacts', appId, 'public', 'data', 'pos_sales', editingSale.id);
              await updateDoc(saleRef, {
                  customer: editingSale.customer
              });
              showNotification('อัปเดตข้อมูลสำเร็จ');
              setEditingSale(null);
          } catch(e) {
              showNotification('อัปเดตไม่สำเร็จ', 'error');
          }
      };

      const handleExportSales = () => {
          const data = filteredSales.map(s => ({
              'Date': new Date(s.createdAt?.seconds * 1000).toLocaleDateString('th-TH'),
              'Time': new Date(s.createdAt?.seconds * 1000).toLocaleTimeString('th-TH'),
              'Sale ID': s.saleId,
              'Customer': s.customer,
              'Seller': s.sellerName,
              'Team': s.sellerTeam,
              'Total Items': s.totalQty,
              'Total Amount': s.totalAmount,
              'Items Detail': s.items.map(i => `${i.name} (${i.qty})`).join(', ')
          }));
          exportToCSV(data, `Sales_Report_${startDate}_${endDate}`);
      };

      return (
          <div className="space-y-6">
              <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><LayoutDashboard/> ภาพรวมยอดขาย {loggedInUser.role !== 'storekeeper' && `(ทีม: ${loggedInUser.team})`}</h2>
                  <button onClick={handleExportSales} className="bg-green-600 text-white px-4 py-2 rounded-lg shadow hover:bg-green-700 flex items-center gap-2 font-bold"><FileDown size={18}/> Export CSV</button>
              </div>
              
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-end">
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">พนักงานขาย</label>
                      <div className="flex items-center gap-2 border rounded-lg px-2 py-2 bg-slate-50">
                          <Search size={16} className="text-slate-400"/>
                          <input className="bg-transparent outline-none text-sm" placeholder="ค้นหาชื่อ..." value={filterSeller} onChange={e => setFilterSeller(e.target.value)} />
                      </div>
                  </div>
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">ตั้งแต่วันที่</label>
                      <input type="date" className="p-2 border rounded-lg text-sm bg-slate-50 outline-none" value={startDate} onChange={e => setStartDate(e.target.value)} />
                  </div>
                  <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">ถึงวันที่</label>
                      <input type="date" className="p-2 border rounded-lg text-sm bg-slate-50 outline-none" value={endDate} onChange={e => setEndDate(e.target.value)} />
                  </div>
                  <button onClick={() => { setFilterSeller(''); setStartDate(''); setEndDate(''); }} className="text-xs text-red-500 hover:underline pb-2">ล้างตัวกรอง</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-gradient-to-br from-green-500 to-emerald-600 text-white p-6 rounded-2xl shadow-lg">
                      <div className="flex items-center gap-4">
                          <div className="p-3 bg-white/20 rounded-xl"><DollarSign size={32}/></div>
                          <div>
                              <p className="text-white/80 text-sm font-medium">ยอดขายรวม (ตามกรอง)</p>
                              <h3 className="text-3xl font-bold">฿{totalRevenue.toLocaleString()}</h3>
                          </div>
                      </div>
                  </div>
                  <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-6 rounded-2xl shadow-lg">
                      <div className="flex items-center gap-4">
                          <div className="p-3 bg-white/20 rounded-xl"><ShoppingBag size={32}/></div>
                          <div>
                              <p className="text-white/80 text-sm font-medium">จำนวนที่ขายได้</p>
                              <h3 className="text-3xl font-bold">{totalItemsSold} ชิ้น</h3>
                          </div>
                      </div>
                  </div>
                  <div className="bg-gradient-to-br from-orange-400 to-red-500 text-white p-6 rounded-2xl shadow-lg">
                      <div className="flex items-center gap-4">
                          <div className="p-3 bg-white/20 rounded-xl"><FileText size={32}/></div>
                          <div>
                              <p className="text-white/80 text-sm font-medium">บิลขายทั้งหมด</p>
                              <h3 className="text-3xl font-bold">{filteredSales.length} ใบ</h3>
                          </div>
                      </div>
                  </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b bg-slate-50 font-bold text-slate-700">ประวัติการขายล่าสุด</div>
                  <div className="max-h-[500px] overflow-y-auto">
                      <table className="w-full text-left text-sm relative">
                          <thead className="bg-slate-50 text-slate-500 sticky top-0 shadow-sm z-10">
                              <tr>
                                  <th className="p-4">วันที่/เวลา</th>
                                  <th className="p-4">ลูกค้า</th>
                                  <th className="p-4">รายการสินค้า (SKU)</th>
                                  <th className="p-4 text-right">ยอดเงิน</th>
                                  <th className="p-4">ผู้ขาย</th>
                                  <th className="p-4 text-center">จัดการ</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                              {filteredSales.slice(0, 50).map(s => (
                                  <tr key={s.id} className="hover:bg-slate-50">
                                      <td className="p-4 text-slate-500 align-top">{new Date(s.createdAt?.seconds * 1000).toLocaleString('th-TH')}</td>
                                      <td className="p-4 font-bold text-slate-700 align-top">{s.customer}</td>
                                      <td className="p-4 align-top">
                                          <div className="flex flex-col gap-1">
                                              {s.items.map((i, idx) => (
                                                  <div key={idx} className="flex gap-2 text-xs">
                                                      <span className="font-bold">{i.qty}x</span>
                                                      <span>{i.name}</span>
                                                      <span className="text-slate-400">({i.sku || '-'})</span>
                                                  </div>
                                              ))}
                                          </div>
                                      </td>
                                      <td className="p-4 text-right font-bold text-green-600 align-top">฿{s.totalAmount.toLocaleString()}</td>
                                      <td className="p-4 text-slate-500 align-top">{s.sellerName}</td>
                                      <td className="p-4 text-center align-top">
                                          <button onClick={() => setEditingSale(s)} className="text-blue-600 hover:bg-blue-50 p-2 rounded flex items-center gap-1 mx-auto text-xs font-bold border border-blue-200">
                                              <Edit size={14}/> จัดการ
                                          </button>
                                      </td>
                                  </tr>
                              ))}
                              {filteredSales.length === 0 && <tr><td colSpan="6" className="p-8 text-center text-slate-400">ยังไม่มีข้อมูลการขาย</td></tr>}
                          </tbody>
                      </table>
                  </div>
              </div>

              {editingSale && (
                  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
                      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                          <div className="p-4 border-b bg-slate-50 flex justify-between items-center">
                              <h3 className="font-bold text-slate-700">จัดการรายการขาย</h3>
                              <button onClick={() => setEditingSale(null)}><X size={20}/></button>
                          </div>
                          <div className="p-6 space-y-4">
                              <div>
                                  <label className="block text-xs font-bold text-slate-500 mb-1">รหัสบิล</label>
                                  <div className="text-sm font-mono bg-slate-100 p-2 rounded">{editingSale.saleId}</div>
                              </div>
                              <form onSubmit={handleUpdateSaleInfo} className="space-y-4">
                                  <div>
                                      <label className="block text-xs font-bold text-slate-500 mb-1">ชื่อลูกค้า</label>
                                      <input className="w-full p-2 border rounded" value={editingSale.customer} onChange={e => setEditingSale({...editingSale, customer: e.target.value})} />
                                  </div>
                                  <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700">บันทึกข้อมูล</button>
                              </form>
                              
                              <div className="border-t pt-4">
                                  <h4 className="font-bold text-red-600 mb-2 text-sm flex items-center gap-2"><AlertTriangle size={16}/> พื้นที่อันตราย</h4>
                                  <p className="text-xs text-slate-500 mb-3">หากต้องการแก้ไขรายการสินค้า หรือยกเลิกบิล กรุณากดปุ่มด้านล่าง ระบบจะทำการคืนสต็อกสินค้าทั้งหมดกลับเข้าคลังทีม</p>
                                  <button onClick={() => handleVoidSale(editingSale)} type="button" className="w-full bg-red-100 text-red-600 py-3 rounded font-bold hover:bg-red-200 border border-red-200 flex items-center justify-center gap-2">
                                      <Trash2 size={18}/> ยกเลิกบิลนี้ (Void & Return Stock)
                                  </button>
                              </div>
                          </div>
                      </div>
                  </div>
              )}
          </div>
      );
  };

  const SummaryReportView = () => { 
      const initialBranch = loggedInUser.role === 'storekeeper' ? '' : loggedInUser.branch;
      const initialTeam = loggedInUser.role === 'requester' ? loggedInUser.team : '';

      const [filters, setFilters] = useState({ 
          branch: initialBranch, 
          team: initialTeam, 
          startDate: new Date().toISOString().split('T')[0], 
          endDate: new Date().toISOString().split('T')[0] 
      }); 
      
      const [beginningStocks, setBeginningStocks] = useState({});

      const branches = [...new Set(dbUsers.map(u => u.branch).filter(Boolean))]; 
      const teams = [...new Set(dbUsers.map(u => u.team).filter(Boolean))]; 
      
      useEffect(() => {
          const saved = localStorage.getItem('pbd_report_beginning');
          if (saved) {
              try { setBeginningStocks(JSON.parse(saved)); } catch(e) {}
          }
      }, []);

      const saveBeginningStock = (id, val) => {
          const newVal = parseInt(val) || 0;
          const newStocks = { ...beginningStocks, [id]: newVal };
          setBeginningStocks(newStocks);
          localStorage.setItem('pbd_report_beginning', JSON.stringify(newStocks));
      };

      const clearAllData = () => {
          if(confirm('คุณต้องการล้างข้อมูลที่บันทึกไว้ในหน้านี้ทั้งหมดใช่หรือไม่?')) {
              setBeginningStocks({});
              localStorage.removeItem('pbd_report_beginning');
              showNotification('ล้างข้อมูลเรียบร้อย');
          }
      };

      const posData = useMemo(() => {
          const salesMap = {};
          posSales.forEach(sale => {
              const saleDate = new Date(sale.createdAt?.seconds * 1000).toISOString().split('T')[0];
              if (saleDate < filters.startDate || saleDate > filters.endDate) return;
              if (filters.branch && sale.sellerBranch !== filters.branch) return;
              if (filters.team && sale.sellerTeam !== filters.team) return;

              sale.items.forEach(item => {
                  if (!salesMap[item.id]) salesMap[item.id] = 0;
                  salesMap[item.id] += parseInt(item.qty || 0);
              });
          });
          return salesMap;
      }, [posSales, filters]);

      const reportData = useMemo(() => { 
          const dataMap = {}; 
          transactions.forEach(t => { 
              const tDate = t.transactionDate || new Date(t.timestamp?.seconds * 1000).toISOString().split('T')[0]; 
              if (tDate < filters.startDate || tDate > filters.endDate) return; 
              if (filters.branch && t.requesterBranch !== filters.branch) return; 
              if (filters.team && t.requesterTeam !== filters.team) return; 
              
              if (!dataMap[t.itemId]) { 
                  dataMap[t.itemId] = { ...t, id: t.itemId, name: t.itemName, sku: t.itemSku, unit: t.itemUnit, totalBorrow: 0, totalReturn: 0 }; 
              } 
              
              if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) { 
                  dataMap[t.itemId].totalBorrow += parseInt(t.quantity || 0); 
              } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) { 
                  dataMap[t.itemId].totalReturn += parseInt(t.quantity || 0); 
              } else if (t.type === 'transfer_team_in' && t.status === 'COMPLETED') {
                  dataMap[t.itemId].totalBorrow += parseInt(t.quantity || 0);
              } else if (t.type === 'transfer_team_out' && t.status === 'COMPLETED') {
                  dataMap[t.itemId].totalReturn += parseInt(t.quantity || 0);
              }
          }); 

          Object.keys(posData).forEach(itemId => {
             if (!dataMap[itemId]) {
                 const itemInfo = items.find(i => i.id === itemId) || { name: 'Unknown', sku: '-', unit: 'ชิ้น' };
                 dataMap[itemId] = { id: itemId, name: itemInfo.name, sku: itemInfo.sku, unit: itemInfo.unit, totalBorrow: 0, totalReturn: 0 };
             }
          });

          return Object.values(dataMap).sort((a,b) => a.name.localeCompare(b.name)); 
      }, [transactions, filters, posData, items]); 
      
      const handlePrint = () => window.print(); 
      
      return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 print:hidden">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><Calculator/> รายงานสรุป (Reconciliation)</h2>
                    <div className="flex gap-2 w-full md:w-auto">
                        <button onClick={clearAllData} className="flex-1 md:flex-none bg-red-100 text-red-600 px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-red-200 border border-red-200"><Eraser size={18}/> ล้างข้อมูล</button>
                        <button onClick={handlePrint} className="flex-1 md:flex-none bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-700 shadow"><FileDown size={18}/> Export PDF</button>
                    </div>
                </div>
                <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row flex-wrap gap-4 items-end">
                    <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">ตั้งแต่วันที่</label><input type="date" className="w-full p-2 border rounded-lg bg-slate-50 outline-none" value={filters.startDate} onChange={e => setFilters({...filters, startDate: e.target.value})} /></div>
                    <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">ถึงวันที่</label><input type="date" className="w-full p-2 border rounded-lg bg-slate-50 outline-none" value={filters.endDate} onChange={e => setFilters({...filters, endDate: e.target.value})} /></div>
                    
                    {loggedInUser.role === 'storekeeper' ? (
                        <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">สาขา</label><select className="w-full p-2 border rounded-lg bg-slate-50 outline-none md:w-40" value={filters.branch} onChange={e => setFilters({...filters, branch: e.target.value})}><option value="">ทุกสาขา</option>{branches.map(b => <option key={b} value={b}>{b}</option>)}</select></div>
                    ) : (
                        <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">สาขา</label><div className="p-2 border rounded-lg bg-slate-100 text-slate-600 md:w-40">{loggedInUser.branch}</div></div>
                    )}

                    {loggedInUser.role === 'requester' ? (
                        <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">ทีม/แผนก</label><div className="p-2 border rounded-lg bg-slate-100 text-slate-600 md:w-40">{loggedInUser.team}</div></div>
                    ) : (
                        <div className="w-full md:w-auto"><label className="block text-xs font-bold text-slate-500 mb-1">ทีม/แผนก</label><select className="w-full p-2 border rounded-lg bg-slate-50 outline-none md:w-40" value={filters.team} onChange={e => setFilters({...filters, team: e.target.value})}><option value="">ทุกทีม</option>{teams.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                    )}
                </div>
            </div>

            <div className="hidden print:block mb-6 text-center">
                <div className="flex justify-center mb-4">{systemConfig.logoUrl && <img src={systemConfig.logoUrl} className="h-16 w-auto object-contain" alt="Logo"/>}</div>
                <h1 className="text-2xl font-bold">รายงานสรุปยอดสินค้า (Reconciliation Report)</h1>
                <p>ช่วงวันที่: {new Date(filters.startDate).toLocaleDateString('th-TH')} - {new Date(filters.endDate).toLocaleDateString('th-TH')}</p>
                <p>สาขา: {filters.branch || 'ทุกสาขา'} | ทีม: {filters.team || 'ทุกทีม'}</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto print:shadow-none print:border">
                <table className="w-full text-left text-sm min-w-[900px]">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b print:bg-slate-100">
                        <tr>
                            <th className="p-4">สินค้า</th>
                            <th className="p-4 text-center bg-yellow-50 text-yellow-800 w-24">ยอดยกมา<br/><span className="text-[10px] font-normal">(กรอกเอง)</span></th>
                            <th className="p-4 text-center bg-blue-50 text-blue-800">เบิก/รับโอน (A)</th>
                            <th className="p-4 text-center bg-pink-50 text-pink-800 w-24">ยอดขาย (B)<br/><span className="text-[10px] font-normal">(จาก POS)</span></th>
                            <th className="p-4 text-center bg-gray-50">ควรเหลือ (C)<br/><span className="text-[10px] font-normal">= ยกมา + A - B</span></th>
                            <th className="p-4 text-center bg-green-50 text-green-800">คืน/โอนออก (D)<br/><span className="text-[10px] font-normal">(ในระบบ)</span></th>
                            <th className="p-4 text-center">ผลต่าง<br/><span className="text-[10px] font-normal">= D - C</span></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {reportData.map(item => { 
                            const beginning = beginningStocks[item.id] || 0;
                            const sales = posData[item.id] || 0; 
                            const totalHandle = beginning + item.totalBorrow;
                            const expectedRemaining = Math.max(0, totalHandle - sales); 
                            const actualReturn = item.totalReturn; 
                            const diff = actualReturn - expectedRemaining; 
                            
                            return (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="p-3">
                                        <div className="font-bold">{item.name}</div>
                                        <div className="text-xs text-slate-400">{item.sku}</div>
                                    </td>
                                    <td className="p-3 text-center bg-yellow-50/30">
                                        <input 
                                            type="number" 
                                            min="0" 
                                            className="w-20 p-1 text-center border border-yellow-200 rounded focus:ring-2 focus:ring-yellow-200 outline-none bg-white print:border-none print:bg-transparent print:font-bold" 
                                            value={beginningStocks[item.id] !== undefined ? beginningStocks[item.id] : ''} 
                                            placeholder="0" 
                                            onChange={(e) => saveBeginningStock(item.id, e.target.value)} 
                                        />
                                    </td>
                                    <td className="p-3 text-center font-bold text-blue-600 bg-blue-50/30">{item.totalBorrow}</td>
                                    <td className="p-3 text-center font-bold text-pink-600 bg-pink-50/30">{sales}</td>
                                    <td className="p-3 text-center font-bold bg-gray-50/30 text-slate-600">{expectedRemaining}</td>
                                    <td className="p-3 text-center font-bold text-green-600 bg-green-50/30">{actualReturn}</td>
                                    <td className="p-3 text-center">
                                        <span className={`px-2 py-1 rounded font-bold ${diff === 0 ? 'text-slate-400' : diff < 0 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                            {diff > 0 ? `+${diff}` : diff}
                                        </span>
                                    </td>
                                </tr>
                            ); 
                        })}
                    </tbody>
                </table>
            </div>
            <style>{`@media print { 
                @page { size: landscape; margin: 10mm; }
                body { -webkit-print-color-adjust: exact; }
                .print\\:hidden { display: none !important; } 
                .print\\:block { display: block !important; }
                .print\\:shadow-none { shadow: none !important; }
                .print\\:border { border: 1px solid #ccc !important; }
            }`}</style>
        </div>
      ); 
  };

  const GroupedInventoryReportView = () => {
      const initialBranch = loggedInUser.role === 'storekeeper' ? '' : loggedInUser.branch;
      const initialTeam = loggedInUser.role === 'requester' ? loggedInUser.team : '';

      const [selectedBranch, setSelectedBranch] = useState(initialBranch);
      const [selectedTeam, setSelectedTeam] = useState(initialTeam);
      const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
      const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
      const [searchTerm, setSearchTerm] = useState('');

      const branches = [...new Set(dbUsers.map(u => u.branch).filter(b => b && b !== 'HQ' && b !== 'HQ Main'))];
      
      const availableTeams = useMemo(() => {
          if (!selectedBranch) return [];
          return [...new Set(dbUsers.filter(u => u.branch === selectedBranch).map(u => u.team).filter(Boolean))];
      }, [selectedBranch, dbUsers]);

      // คำนวณสต็อกและจัดกลุ่ม
      const groupedData = useMemo(() => {
          let baseItems = [];

          if (!selectedBranch) {
              // กรณีไม่เลือกสาขา (ดูสต็อก HQ รวม)
              baseItems = items.map(i => ({ ...i, calculatedStock: parseInt(i.stock || 0) }));
          } else {
              // กรณีเลือกสาขา -> คำนวณจาก Transaction เหมือน BranchStockView
              const stockMap = {};

              transfers.forEach(t => {
                  if (t.toBranch === selectedBranch && (t.status === 'RECEIVED' || t.status === 'DISCREPANCY')) {
                      const transferDate = new Date(t.receivedAt?.seconds * 1000 || t.createdAt?.seconds * 1000).toISOString().split('T')[0];
                      if (transferDate >= startDate && transferDate <= endDate) {
                          t.items.forEach(item => {
                                if (!stockMap[item.id]) stockMap[item.id] = { ...item, totalIn: 0, heldQty: 0, shelfQty: 0 };
                                const qty = item.scannedQty !== undefined ? item.scannedQty : item.quantity;
                                stockMap[item.id].totalIn += parseInt(qty || 0);
                           });
                      }
                  }
                  if (t.fromBranch === selectedBranch && t.type === 'inter_branch' && (t.status === 'IN_TRANSIT' || t.status === 'RECEIVED')) {
                       const transferDate = new Date(t.createdAt?.seconds * 1000).toISOString().split('T')[0];
                       if (transferDate >= startDate && transferDate <= endDate) {
                            t.items.forEach(item => {
                                if (!stockMap[item.id]) stockMap[item.id] = { ...item, totalIn: 0, heldQty: 0, shelfQty: 0 };
                                stockMap[item.id].totalIn -= parseInt(item.quantity || 0);
                            });
                       }
                  }
              });

              transactions.forEach(t => {
                  const tDate = t.transactionDate || new Date(t.timestamp?.seconds * 1000).toISOString().split('T')[0];
                  if (t.requesterBranch === selectedBranch && tDate >= startDate && tDate <= endDate) {
                      if (!stockMap[t.itemId]) stockMap[t.itemId] = { id: t.itemId, name: t.itemName, sku: t.itemSku, imageUrl: null, totalIn: 0, heldQty: 0, shelfQty: 0, unit: t.itemUnit };
                      
                      const qty = parseInt(t.quantity || 0);
                      const isTargetTeam = !selectedTeam || t.requesterTeam === selectedTeam;

                      if (selectedTeam && isTargetTeam) {
                            if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) stockMap[t.itemId].heldQty += qty;
                            else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) stockMap[t.itemId].heldQty -= qty;
                            else if (t.type === 'sale' && t.status === 'COMPLETED') stockMap[t.itemId].heldQty -= qty;
                            else if (t.type === 'sale_return' && t.status === 'COMPLETED') stockMap[t.itemId].heldQty += qty;
                            else if (t.type === 'transfer_team_in' && t.status === 'COMPLETED') stockMap[t.itemId].heldQty += qty;
                            else if (t.type === 'transfer_team_out' && t.status === 'COMPLETED') stockMap[t.itemId].heldQty -= qty;
                      }

                      if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) stockMap[t.itemId].shelfQty -= qty;
                      else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) stockMap[t.itemId].shelfQty += qty;
                  }
              });

              Object.values(stockMap).forEach(i => { i.shelfQty += i.totalIn; });

              baseItems = Object.values(stockMap).map(i => ({
                  ...i,
                  calculatedStock: selectedTeam ? i.heldQty : i.shelfQty
              })).filter(i => i.calculatedStock > 0);
          }

          // จัดกลุ่มรวมยอดตามชื่อสินค้า
          const map = {};
          baseItems.forEach(item => {
              const name = (item.name || 'ไม่ระบุชื่อ').trim();
              if (!map[name]) {
                  map[name] = {
                      name: name,
                      category: item.category || 'ทั่วไป',
                      unit: item.itemUnit || item.unit || 'ชิ้น',
                      totalStock: 0,
                      skuCount: 0,
                      skuList: [],
                      imageUrl: item.imageUrl // ดึงรูปแรกที่เจอมาแสดง
                  };
              }
              map[name].totalStock += parseInt(item.calculatedStock || 0);
              
              if (item.sku && !map[name].skuList.includes(item.sku)) {
                  map[name].skuCount += 1;
                  map[name].skuList.push(item.sku);
              }
          });

          // แปลง Object เป็น Array, กรองตามคำค้นหา และเรียงลำดับ
          return Object.values(map)
              .filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase()))
              .sort((a, b) => a.name.localeCompare(b.name));
      }, [items, transfers, transactions, selectedBranch, selectedTeam, startDate, endDate, searchTerm]);

      const handleExport = () => {
          const dataToExport = groupedData.map(item => ({
              'ชื่อสินค้า': item.name,
              'หมวดหมู่': item.category,
              'จำนวน SKU รวม': item.skuCount,
              'จำนวนคงเหลือทั้งหมด': item.totalStock,
              'หน่วย': item.unit,
              'รายการ SKU (อ้างอิง)': item.skuList.join(', '),
              'สาขา': selectedBranch || 'HQ (ส่วนกลาง)',
              'ทีม': selectedBranch ? (selectedTeam || 'รวมทุกทีม (คลังสาขา)') : '-'
          }));
          exportToCSV(dataToExport, `สรุปสต็อกแบบกลุ่ม_${selectedBranch || 'HQ'}_${startDate}_${endDate}`);
      };

      return (
          <div className="space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 print:hidden">
                  <div>
                      <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                          <Layers className="text-blue-600" /> สรุปสต็อกรวม (ตามชื่อสินค้า)
                      </h2>
                      <p className="text-slate-500 text-sm mt-1">รายงานนี้จะนำสินค้าที่มีชื่อเหมือนกันมารวมยอดคงเหลือ โดยไม่แยกตาม SKU</p>
                  </div>
              </div>

              {/* Filters Section */}
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row flex-wrap gap-4 items-end print:hidden">
                    <div className="w-full md:w-auto">
                        <label className="block text-xs font-bold text-slate-500 mb-1">ตั้งแต่วันที่</label>
                        <input type="date" className="w-full p-2 border rounded-lg bg-slate-50 outline-none" value={startDate} onChange={e => setStartDate(e.target.value)} disabled={!selectedBranch} />
                    </div>
                    <div className="w-full md:w-auto">
                        <label className="block text-xs font-bold text-slate-500 mb-1">ถึงวันที่</label>
                        <input type="date" className="w-full p-2 border rounded-lg bg-slate-50 outline-none" value={endDate} onChange={e => setEndDate(e.target.value)} disabled={!selectedBranch} />
                    </div>
                    
                    {/* Branch Filter */}
                    {loggedInUser.role === 'storekeeper' ? (
                        <div className="w-full md:w-auto">
                            <label className="text-xs text-slate-500 block mb-1 font-bold">สาขา</label>
                            <select className="p-2 border rounded-lg bg-white shadow-sm outline-none w-full md:w-40" value={selectedBranch} onChange={e => { setSelectedBranch(e.target.value); setSelectedTeam(''); }}>
                                <option value="">-- HQ (คลังใหญ่) --</option>
                                {branches.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                    ) : (
                         <div className="w-full md:w-auto">
                           <label className="text-xs text-slate-500 block mb-1 font-bold">สาขา</label>
                           <div className="p-2 border rounded-lg bg-slate-100 text-slate-600 w-full md:w-40 font-bold">{selectedBranch}</div>
                        </div>
                    )}

                    {/* Team Filter */}
                    {selectedBranch && (
                        <div className="w-full md:w-auto">
                            <label className="text-xs text-slate-500 block mb-1 font-bold">กรองตามทีม/แผนก</label>
                            {loggedInUser.role === 'requester' ? (
                                <div className="p-2 border rounded-lg bg-slate-100 text-slate-600 w-full md:w-40 font-bold">{selectedTeam} (ถือครอง)</div>
                            ) : (
                                <select className="p-2 border rounded-lg bg-white shadow-sm outline-none w-full md:w-40" value={selectedTeam} onChange={e => setSelectedTeam(e.target.value)}>
                                    <option value="">-- รวม (คลังสาขา) --</option>
                                    {availableTeams.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            )}
                        </div>
                    )}

                    <div className="w-full md:w-auto flex-1">
                        <label className="text-xs text-slate-500 block mb-1 font-bold">ค้นหาสินค้า</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 text-gray-400" size={18}/>
                            <input 
                                className="w-full pl-10 pr-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-sm" 
                                placeholder="ค้นหาชื่อสินค้า..." 
                                value={searchTerm} 
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    
                    <button onClick={handleExport} className="w-full md:w-auto bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 whitespace-nowrap shadow-sm font-medium text-sm">
                        <FileDown size={18}/> Export CSV
                    </button>
              </div>

              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100 flex flex-wrap gap-6 shadow-sm">
                  <div>
                      <p className="text-xs text-blue-600 font-bold mb-1">ชื่อสินค้าทั้งหมด (กลุ่ม)</p>
                      <p className="text-2xl font-black text-slate-800">{groupedData.length}</p>
                  </div>
                  <div>
                      <p className="text-xs text-blue-600 font-bold mb-1">ชิ้นส่วนในคลังทั้งหมด (รวมทุก SKU)</p>
                      <p className="text-2xl font-black text-slate-800">{groupedData.reduce((sum, item) => sum + item.totalStock, 0).toLocaleString()}</p>
                  </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
                          <tr>
                              <th className="p-4 w-16 text-center">#</th>
                              <th className="p-4 w-20 text-center">รูป</th>
                              <th className="p-4">ชื่อสินค้า</th>
                              <th className="p-4 text-center">จำนวน SKU ย่อย</th>
                              <th className="p-4 text-right">ยอดคงเหลือรวม</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                          {groupedData.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                  <td className="p-4 text-center text-slate-400 text-sm">{idx + 1}</td>
                                  <td className="p-4">
                                      {item.imageUrl ? 
                                          <img src={item.imageUrl} className="w-10 h-10 rounded object-cover border bg-white mx-auto"/> : 
                                          <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center text-slate-300 mx-auto"><Package size={16}/></div>
                                      }
                                  </td>
                                  <td className="p-4">
                                      <div className="font-bold text-slate-800 text-base">{item.name}</div>
                                      <div className="text-xs text-slate-500 mt-0.5">หมวดหมู่: {item.category}</div>
                                  </td>
                                  <td className="p-4 text-center">
                                      <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-full text-xs font-bold border border-slate-200">
                                          {item.skuCount} SKU
                                      </span>
                                  </td>
                                  <td className="p-4 text-right">
                                      <span className={`text-lg font-black ${item.totalStock > 0 ? 'text-blue-600' : 'text-red-500'}`}>
                                          {item.totalStock.toLocaleString()}
                                      </span>
                                      <span className="text-sm text-slate-500 ml-1">{item.unit}</span>
                                  </td>
                              </tr>
                          ))}
                          {groupedData.length === 0 && (
                              <tr>
                                  <td colSpan="5" className="p-10 text-center text-slate-400">ไม่พบข้อมูลสินค้า</td>
                              </tr>
                          )}
                      </tbody>
                  </table>
              </div>
          </div>
      );
  };

  const BranchStockView = () => {
    const initialBranch = loggedInUser.role === 'storekeeper' ? '' : loggedInUser.branch;
    const initialTeam = loggedInUser.role === 'requester' ? loggedInUser.team : '';

    const [selectedBranch, setSelectedBranch] = useState(initialBranch);
    const [selectedTeam, setSelectedTeam] = useState(initialTeam);
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [collapsedGroups, setCollapsedGroups] = useState({});
    
    const branches = [...new Set(dbUsers.map(u => u.branch).filter(b => b && b !== 'HQ' && b !== 'HQ Main'))];
    
    const availableTeams = useMemo(() => {
        if (!selectedBranch) return [];
        return [...new Set(dbUsers.filter(u => u.branch === selectedBranch).map(u => u.team).filter(Boolean))];
    }, [selectedBranch, dbUsers]);

    const branchStock = useMemo(() => {
        if (!selectedBranch) return [];
        const stockMap = {};

        transfers.forEach(t => {
            if (t.toBranch === selectedBranch && (t.status === 'RECEIVED' || t.status === 'DISCREPANCY')) {
                const transferDate = new Date(t.receivedAt?.seconds * 1000 || t.createdAt?.seconds * 1000).toISOString().split('T')[0];
                if (transferDate >= startDate && transferDate <= endDate) {
                    t.items.forEach(item => {
                          if (!stockMap[item.id]) stockMap[item.id] = { ...item, totalIn: 0, heldQty: 0, shelfQty: 0 };
                          const qty = item.scannedQty !== undefined ? item.scannedQty : item.quantity;
                          stockMap[item.id].totalIn += parseInt(qty || 0);
                     });
                }
            }
            if (t.fromBranch === selectedBranch && t.type === 'inter_branch' && (t.status === 'IN_TRANSIT' || t.status === 'RECEIVED')) {
                 const transferDate = new Date(t.createdAt?.seconds * 1000).toISOString().split('T')[0];
                 if (transferDate >= startDate && transferDate <= endDate) {
                      t.items.forEach(item => {
                          if (!stockMap[item.id]) stockMap[item.id] = { ...item, totalIn: 0, heldQty: 0, shelfQty: 0 };
                          stockMap[item.id].totalIn -= parseInt(item.quantity || 0);
                      });
                 }
            }
        });

        transactions.forEach(t => {
            const tDate = t.transactionDate || new Date(t.timestamp?.seconds * 1000).toISOString().split('T')[0];
            if (t.requesterBranch === selectedBranch && tDate >= startDate && tDate <= endDate) {
                if (!stockMap[t.itemId]) stockMap[t.itemId] = { id: t.itemId, name: t.itemName, sku: t.itemSku, imageUrl: null, totalIn: 0, heldQty: 0, shelfQty: 0, unit: t.itemUnit };
                
                const qty = parseInt(t.quantity || 0);
                const isTargetTeam = !selectedTeam || t.requesterTeam === selectedTeam;

                if (selectedTeam && isTargetTeam) {
                      if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) {
                          stockMap[t.itemId].heldQty += qty;
                      } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) {
                          stockMap[t.itemId].heldQty -= qty;
                      } else if (t.type === 'sale' && t.status === 'COMPLETED') { 
                          stockMap[t.itemId].heldQty -= qty;
                      } else if (t.type === 'sale_return' && t.status === 'COMPLETED') {
                          stockMap[t.itemId].heldQty += qty;
                      } else if (t.type === 'transfer_team_in' && t.status === 'COMPLETED') {
                          stockMap[t.itemId].heldQty += qty;
                      } else if (t.type === 'transfer_team_out' && t.status === 'COMPLETED') {
                          stockMap[t.itemId].heldQty -= qty;
                      }
                }

                if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) {
                      stockMap[t.itemId].shelfQty -= qty;
                } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) {
                      stockMap[t.itemId].shelfQty += qty;
                }
            }
        });

        Object.values(stockMap).forEach(i => {
            i.shelfQty += i.totalIn;
        });

        return Object.values(stockMap)
            .filter(i => selectedTeam ? i.heldQty > 0 : i.shelfQty > 0)
            .sort((a, b) => a.name.localeCompare(b.name));

    }, [transfers, transactions, selectedBranch, selectedTeam, startDate, endDate]);

    const groupedBranchStock = useMemo(() => groupByCategory(branchStock), [branchStock]);
    const toggleGroup = (group) => setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }));
    const handlePrint = () => window.print();
    const handleExport = () => {
        const dataToExport = branchStock.map(item => ({
            'ชื่อสินค้า': item.name,
            'รหัส (SKU)': item.sku,
            'หน่วย': item.itemUnit || item.unit,
            'จำนวนคงเหลือ': selectedTeam ? item.heldQty : item.shelfQty,
            'ทีม': selectedTeam || 'คลังสาขา (Shelf)'
        }));
        exportToCSV(dataToExport, `สต็อกสาขา_${selectedBranch}_${selectedTeam || 'All'}`);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 print:hidden">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><Store/> คลังสินค้าสาขา</h2>
                    <p className="text-slate-500 text-sm mt-1">
                        {selectedTeam ? `รายการสินค้าที่ทีม ${selectedTeam} ถือครองอยู่` : 'สินค้าคงเหลือบนชั้นวาง (พร้อมเบิก)'}
                    </p>
                </div>
                <div className="flex flex-col md:flex-row flex-wrap gap-2 w-full md:w-auto items-end">
                    {loggedInUser.role === 'storekeeper' ? (
                        <div>
                           <label className="text-xs text-slate-500 block mb-1">สาขา</label>
                           <select className="p-2 border rounded-lg bg-white shadow-sm outline-none w-full md:w-auto" value={selectedBranch} onChange={e => { setSelectedBranch(e.target.value); setSelectedTeam(''); }}>
                               <option value="">-- เลือกสาขา --</option>
                               {branches.map(b => <option key={b} value={b}>{b}</option>)}
                           </select>
                        </div>
                    ) : (
                         <div>
                           <label className="text-xs text-slate-500 block mb-1">สาขา</label>
                           <div className="p-2 border rounded-lg bg-slate-100 text-slate-600 w-full md:w-auto font-bold">{selectedBranch}</div>
                        </div>
                    )}

                    {selectedBranch && (
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">กรองตามทีม/แผนก</label>
                            {loggedInUser.role === 'requester' ? (
                                <div className="p-2 border rounded-lg bg-slate-100 text-slate-600 w-full md:w-40 font-bold">{selectedTeam} (ของที่ถืออยู่)</div>
                            ) : (
                                <select className="p-2 border rounded-lg bg-white shadow-sm outline-none w-full md:w-40" value={selectedTeam} onChange={e => setSelectedTeam(e.target.value)}>
                                    <option value="">-- ของในสโตร์ (STORE) --</option>
                                    {availableTeams.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            )}
                        </div>
                    )}
                    <div>
                        <label className="text-xs text-slate-500 block mb-1">ตั้งแต่วันที่</label>
                        <input type="date" className="p-2 border rounded-lg bg-white shadow-sm outline-none w-36" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </div>
                    <div>
                         <label className="text-xs text-slate-500 block mb-1">ถึงวันที่</label>
                         <input type="date" className="p-2 border rounded-lg bg-white shadow-sm outline-none w-36" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </div>
                    <button onClick={handleExport} className="bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"><FileDown size={18}/> Excel</button>
                    <button onClick={handlePrint} className="bg-slate-700 text-white px-3 py-2 rounded-lg hover:bg-slate-800"><Printer size={18}/></button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
                <table className="w-full text-left min-w-[600px]">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
                        <tr>
                            <th className="p-4 w-16 text-center">#</th>
                            <th className="p-4 w-20 text-center print:hidden">รูป</th>
                            <th className="p-4">ชื่อสินค้า</th>
                            <th className="p-4 w-32">รหัส (SKU)</th>
                            <th className="p-4 w-32 text-center">{selectedTeam ? 'ถือครอง (ชิ้น)' : 'คงเหลือ (ชิ้น)'}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {Object.entries(groupedBranchStock).map(([category, catItems]) => {
                             const isCollapsed = collapsedGroups[category];
                             return (
                                <React.Fragment key={category}>
                                    <tr 
                                        className="bg-slate-100/80 cursor-pointer hover:bg-slate-200/80 transition-colors"
                                        onClick={() => toggleGroup(category)}
                                    >
                                        <td colSpan="5" className="px-4 py-3 font-bold text-slate-700 text-sm border-t border-b border-slate-200">
                                            <div className="flex items-center gap-2">
                                                {isCollapsed ? <ChevronRight size={16}/> : <ChevronDown size={16}/>}
                                                <span>{category}</span>
                                                <span className="ml-auto bg-white px-2 py-0.5 rounded-full text-xs border border-slate-200 text-slate-500 font-normal">
                                                    {catItems.length} รายการ
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    {!isCollapsed && catItems.map((item, idx) => (
                                        <tr key={item.id} className="hover:bg-slate-50">
                                            <td className="p-4 text-center text-slate-400">{idx + 1}</td>
                                            <td className="p-4 text-center print:hidden">
                                                {item.imageUrl ? <img src={item.imageUrl} className="w-10 h-10 rounded object-cover mx-auto bg-slate-50"/> : <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center mx-auto"><Package size={16}/></div>}
                                            </td>
                                            <td className="p-4 font-medium">
                                                {item.name}
                                                {selectedTeam && <div className="text-xs text-blue-500 mt-1">อยู่ที่ทีม: {selectedTeam}</div>}
                                            </td>
                                            <td className="p-4 text-slate-500">{item.sku || '-'}</td>
                                            <td className="p-4 text-center font-bold text-blue-600 text-lg">
                                                {selectedTeam ? item.heldQty : item.shelfQty}
                                            </td>
                                        </tr>
                                    ))}
                                </React.Fragment>
                             );
                        })}
                        {branchStock.length === 0 && (
                             <tr><td colSpan="5" className="p-8 text-center text-slate-400">ไม่พบข้อมูลสินค้า</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
  };

  const DashboardView = () => {
      const myBranchStockCount = useMemo(() => {
          if (loggedInUser.role !== 'approver') return 0;
          const receivedItemIds = new Set();
          transfers.forEach(t => {
              if(t.toBranch === loggedInUser.branch && (t.status === 'RECEIVED' || t.status === 'DISCREPANCY')) {
                  t.items.forEach(i => receivedItemIds.add(i.id));
              }
          });
          return receivedItemIds.size;
      }, [transfers, loggedInUser]);

      return (
      <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {loggedInUser.role === 'storekeeper' && (
                  <>
                    <div className="bg-blue-500 text-white p-6 rounded-xl shadow-lg shadow-blue-200">
                        <h3 className="font-semibold opacity-80 flex items-center gap-2"><Package size={18}/> สินค้าทั้งหมด (HQ)</h3>
                        <p className="text-3xl font-bold mt-2">{items.length}</p>
                    </div>
                    <div className="bg-orange-500 text-white p-6 rounded-xl shadow-lg shadow-orange-200">
                        <h3 className="font-semibold opacity-80 flex items-center gap-2"><AlertTriangle size={18}/> สินค้าใกล้หมด</h3>
                        <p className="text-3xl font-bold mt-2">{items.filter(i => i.stock <= (i.minStock || 5)).length}</p>
                    </div>
                  </>
              )}

              {loggedInUser.role === 'approver' && (
                  <>
                    <div className="bg-blue-500 text-white p-6 rounded-xl shadow-lg shadow-blue-200">
                        <h3 className="font-semibold opacity-80 flex items-center gap-2"><Store size={18}/> รายการสินค้าในสาขา</h3>
                        <p className="text-3xl font-bold mt-2">{myBranchStockCount} รายการ</p>
                        <p className="text-xs opacity-70 mt-1">ที่เคยมีการรับเข้าสต็อกสาขา</p>
                    </div>
                  </>
              )}
              
              {(loggedInUser.role === 'approver' || loggedInUser.role === 'storekeeper') && (
                  <div className="bg-purple-500 text-white p-6 rounded-xl shadow-lg shadow-purple-200">
                      <h3 className="font-semibold opacity-80 flex items-center gap-2"><Clock size={18}/> รออนุมัติ</h3>
                      <p className="text-3xl font-bold mt-2">{transactions.filter(t => t.status === 'PENDING' && (loggedInUser.role === 'storekeeper' || t.requesterBranch === loggedInUser.branch)).length}</p>
                  </div>
              )}

              {loggedInUser.role !== 'approver' && (
                  <div className="bg-green-500 text-white p-6 rounded-xl shadow-lg shadow-green-200">
                      <h3 className="font-semibold opacity-80 flex items-center gap-2"><CheckCircle size={18}/> สำเร็จวันนี้</h3>
                      <p className="text-3xl font-bold mt-2">{transactions.filter(t => t.status === 'COMPLETED' || t.status === 'ISSUED' || t.status === 'RETURNED').length}</p>
                  </div>
              )}
          </div>
          
          <div className="mt-8">
              <h3 className="font-bold text-lg mb-4 text-slate-700 flex items-center gap-2"><Truck/> สถานะการโอนสินค้าล่าสุด (Active)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {transfers
                    .filter(t => t.status !== 'RECEIVED' && t.status !== 'CANCELLED') 
                    .filter(t => {
                        if (loggedInUser.role === 'storekeeper') return true;
                        return t.fromBranch === loggedInUser.branch || t.toBranch === loggedInUser.branch;
                    })
                    .map(t => (
                      <div 
                        key={t.id} 
                        onClick={() => handleTransferClick(t)}
                        className="bg-white p-4 rounded-lg border shadow-sm hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
                      >
                          <div className="flex justify-between items-start mb-2">
                              <span className={`text-xs px-2 py-0.5 rounded ${TRANSFER_STATUS[t.status]?.color}`}>{TRANSFER_STATUS[t.status]?.label}</span>
                              <span className="text-xs text-slate-400">{new Date(t.createdAt?.seconds*1000).toLocaleDateString('th-TH')}</span>
                          </div>
                          <div className="font-bold flex items-center gap-2 group-hover:text-blue-600 transition-colors">
                            {t.fromBranch} <ArrowRightLeft size={14} className="text-slate-300"/> {t.toBranch}
                          </div>
                          <div className="text-sm text-slate-500 mt-1">{t.totalItems} รายการ ({t.totalQuantity} ชิ้น)</div>
                          {t.status === 'IN_TRANSIT' && (
                              <div className="mt-2 text-xs font-bold text-blue-500 flex items-center gap-1">
                                  คลิกเพื่อตรวจรับของ <ChevronRight size={12}/>
                              </div>
                          )}
                      </div>
                  ))}
                  {transfers.filter(t => t.status !== 'RECEIVED' && t.status !== 'CANCELLED').length === 0 && <div className="text-slate-400 text-sm col-span-full text-center py-4 border border-dashed rounded-lg">ไม่มีรายการโอนที่ค้างอยู่</div>}
              </div>
          </div>
      </div>
  );
  };

  const TeamTransferView = () => {
      const [searchTerm, setSearchTerm] = useState('');
      const [collapsedGroups, setCollapsedGroups] = useState({});

      const branchTeams = useMemo(() => {
          return [...new Set(dbUsers
            .filter(u => u.branch === loggedInUser.branch && u.team && u.team !== loggedInUser.team)
            .map(u => u.team))];
      }, [dbUsers, loggedInUser]);

      const heldItems = useMemo(() => {
        if (!loggedInUser.branch || !loggedInUser.team) return [];
        return getTeamStock(loggedInUser.branch, loggedInUser.team);
      }, [transactions, loggedInUser]);

      const filteredItems = heldItems.filter(i => 
          i.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
          i.sku?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      const groupedItems = groupByCategory(filteredItems);

      const toggleGroup = (group) => setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }));

      const addToCart = (item) => {
          const hasPending = transactions.some(t => 
              t.itemId === item.id && 
              t.status === 'PENDING' && 
              t.requesterTeam === loggedInUser.team && 
              t.type === 'team_transfer_request'
          );
          if(hasPending) {
              showNotification(`สินค้า ${item.name} มีรายการโอนที่กำลังรออนุมัติอยู่ ไม่สามารถทำรายการซ้ำได้`, 'error');
              return;
          }

          setReqCart(prev => {
              const ex = prev.find(x => x.id === item.id);
              if (ex) {
                  if (ex.quantity >= item.stock) { showNotification('เกินจำนวนที่มี', 'error'); return prev; }
                  return prev.map(x => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x);
              }
              return [...prev, { ...item, quantity: 1 }];
          });
          showNotification(`เพิ่ม ${item.name}`);
      };

      const updateQty = (id, delta) => setReqCart(prev => prev.map(i => i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i));

      const handleKeyDown = (e) => {
          if(e.key === 'Enter' && searchTerm) {
              const term = searchTerm.toLowerCase().trim();
              const ex = heldItems.find(i => i.sku?.toLowerCase().trim() === term || i.name?.toLowerCase().trim() === term);
              if(ex) { addToCart(ex); setSearchTerm(''); return; }
              if(filteredItems.length === 1) { addToCart(filteredItems[0]); setSearchTerm(''); }
              else if (filteredItems.length === 0) { showNotification('ไม่พบสินค้าที่ค้นหา/สแกน', 'error'); setSearchTerm(''); }
          }
      };

      return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-100px)]">
              <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
                    <div className="p-4 border-b bg-slate-50 flex flex-col gap-2">
                      <div className="flex justify-between items-center">
                          <h3 className="font-bold text-slate-700 flex items-center gap-2"><MoveRight/> โอนสินค้าระหว่างทีม (ภายในสาขา)</h3>
                      </div>
                      <div className="flex gap-2 items-center bg-white border-2 border-blue-100 p-2 rounded-lg focus-within:border-blue-400 transition-colors">
                          <ScanBarcode className="text-blue-500"/>
                          <input 
                              autoFocus 
                              className="flex-1 bg-transparent outline-none" 
                              placeholder="สแกนบาร์โค้ด หรือค้นหาชื่อสินค้าที่ถืออยู่..." 
                              value={searchTerm} 
                              onChange={e => setSearchTerm(e.target.value)}
                              onKeyDown={handleKeyDown}
                          />
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-0 scrollbar-thin">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                                <tr><th className="p-3 text-sm font-semibold">สินค้า</th><th className="p-3 text-sm text-center">คงเหลือ</th><th className="p-3 text-center">เลือก</th></tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {Object.entries(groupedItems).map(([category, catItems]) => {
                                   const isCollapsed = collapsedGroups[category];
                                   return (
                                     <React.Fragment key={category}>
                                            <tr className="bg-slate-50/80 cursor-pointer hover:bg-slate-100" onClick={() => toggleGroup(category)}>
                                                <td colSpan="3" className="px-3 py-2 text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                                    {isCollapsed ? <ChevronRight size={14}/> : <ChevronDown size={14}/>} {category} ({catItems.length})
                                                </td>
                                            </tr>
                                            {!isCollapsed && catItems.map(item => (
                                                <tr key={item.id} onClick={() => addToCart(item)} className="hover:bg-blue-50 cursor-pointer">
                                                    <td className="p-3">
                                                        <div className="font-medium text-sm">{item.name}</div>
                                                        <div className="text-xs text-slate-500">{item.sku}</div>
                                                    </td>
                                                    <td className="p-3 text-center text-blue-600 font-bold">{item.stock}</td>
                                                    <td className="p-3 text-center"><button className="bg-blue-600 text-white p-1 rounded-full"><Plus size={16}/></button></td>
                                                </tr>
                                            ))}
                                     </React.Fragment>
                                   );
                               })}
                               {filteredItems.length === 0 && <tr><td colSpan="3" className="text-center py-10 text-slate-400">ไม่พบรายการสินค้าที่ทีมถืออยู่</td></tr>}
                            </tbody>
                        </table>
                    </div>
              </div>
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col h-full min-h-0">
                  <div className="p-4 bg-indigo-600 text-white rounded-t-xl shadow-md"><h3 className="font-bold flex items-center gap-2"><ShoppingCart size={20}/> รายการโอนย้ายทีม</h3></div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 scrollbar-thin scrollbar-thumb-slate-300">
                      {reqCart.map(item => (
                          <div key={item.id} className="flex gap-3 items-center bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                              <div className="flex-1">
                                  <p className="font-bold text-sm line-clamp-1">{item.name}</p>
                                  <div className="text-xs text-slate-500 font-mono">{item.sku}</div>
                              </div>
                              <div className="flex items-center gap-1"><button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight className="rotate-180" size={14}/></button><span className="font-bold w-6 text-center">{item.quantity}</span><button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight size={14}/></button></div>
                              <button onClick={() => setReqCart(reqCart.filter(x => x.id !== item.id))} className="text-red-400 p-1"><X size={16}/></button>
                          </div>
                      ))}
                      {reqCart.length === 0 && <div className="text-center text-slate-400 mt-10">เลือกสินค้าเพื่อโอน</div>}
                  </div>
                  <div className="p-4 border-t bg-white space-y-3 rounded-b-xl shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                      <div className="flex justify-between items-center text-sm font-bold text-slate-700">
                          <span>จำนวน: {reqCart.length} รายการ</span>
                          <span className="text-indigo-600">รวมทั้งหมด: {reqCart.reduce((sum, item) => sum + item.quantity, 0)} ชิ้น</span>
                      </div>
                      <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">โอนไปให้ทีม</label>
                          <select className="w-full p-2 border border-slate-300 rounded-lg outline-none" value={targetTeam} onChange={(e) => setTargetTeam(e.target.value)}>
                              <option value="">-- เลือกทีมปลายทาง --</option>
                              {branchTeams.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                      </div>
                      <button 
                        onClick={() => handleBatchRequest(reqCart, 'team_transfer_request', 'โอนย้ายภายในสาขา', new Date().toISOString().split('T')[0], loggedInUser.team, targetTeam)} 
                        disabled={reqCart.length === 0 || !targetTeam} 
                        className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 shadow-lg"
                      >
                          ยืนยันการโอน (รอหัวหน้าอนุมัติ)
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  const TransferReceiveView = () => { const [scanInput, setScanInput] = useState(''); const inputRef = useRef(null); const myTransfers = transfers.filter(t => (t.toBranch === loggedInUser.branch || loggedInUser.role === 'storekeeper') && (t.status === 'IN_TRANSIT' || t.status === 'WAITING_APPROVAL')); const handleScanReceive = (e) => { if (e.key === 'Enter' && scanInput && selectedTransfer) { const scannedSku = scanInput.toLowerCase().trim(); const targetIndex = selectedTransfer.items.findIndex(i => (i.sku && i.sku.toLowerCase() === scannedSku) || i.name.toLowerCase().includes(scannedSku) ); if (targetIndex !== -1) { const updatedItems = [...selectedTransfer.items]; const item = updatedItems[targetIndex]; if (item.scannedQty < item.quantity) { item.scannedQty = (item.scannedQty || 0) + 1; setSelectedTransfer({ ...selectedTransfer, items: updatedItems }); showNotification(`นับ ${item.name} (${item.scannedQty}/${item.quantity})`); } else { showNotification(`สินค้า ${item.name} ครบตามจำนวนแล้ว`, 'warning'); } } else { showNotification('สินค้านี้ไม่มีในใบส่งของ!', 'error'); } setScanInput(''); } }; useEffect(() => { if (selectedTransfer && inputRef.current) { inputRef.current.focus(); } }, [selectedTransfer]); if (selectedTransfer) { return (<div className="bg-white rounded-xl shadow-lg border border-slate-200 h-[calc(100vh-100px)] flex flex-col min-h-0"><div className="p-4 border-b bg-slate-50 flex justify-between items-center"><div><button onClick={() => setSelectedTransfer(null)} className="text-sm text-slate-500 hover:underline mb-1">← กลับ</button><h3 className="font-bold text-lg flex items-center gap-2"><ClipboardCheck/> ตรวจรับสินค้า (Reconciliation)</h3><p className="text-sm text-slate-500">จาก: {selectedTransfer.fromBranch} | วันที่: {new Date(selectedTransfer.createdAt?.seconds * 1000).toLocaleDateString('th-TH')}</p></div><div className="text-right"><span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-bold">{selectedTransfer.status}</span></div></div><div className="p-4 bg-blue-50 border-b"><div className="flex gap-2 items-center bg-white p-2 rounded-lg border border-blue-200 shadow-sm"><ScanBarcode className="text-blue-500"/><input ref={inputRef} autoFocus className="flex-1 outline-none" placeholder="ยิงบาร์โค้ดสินค้าที่หยิบออกจากกล่อง..." value={scanInput} onChange={e => setScanInput(e.target.value)} onKeyDown={handleScanReceive} /></div><p className="text-xs text-slate-500 mt-2">* ยิงบาร์โค้ดสินค้าทีละชิ้นเพื่อตรวจนับ ระบบจะเปรียบเทียบยอดให้อัตโนมัติ</p></div><div className="flex-1 overflow-y-auto p-4"><table className="w-full text-left border-collapse min-w-[500px]"><thead><tr className="text-slate-500 text-sm border-b"><th className="pb-2">สินค้า</th><th className="pb-2 text-center">ส่งมา</th><th className="pb-2 text-center">นับจริง</th><th className="pb-2 text-center">สถานะ</th></tr></thead><tbody>{selectedTransfer.items.map((item, idx) => { const isComplete = item.scannedQty === item.quantity; return (<tr key={idx} className="border-b last:border-0"><td className="py-3"><div className="flex items-center gap-3">{item.imageUrl ? <img src={item.imageUrl} className="w-10 h-10 rounded object-cover"/> : <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center"><Package size={16}/></div>}<div><p className="font-medium text-sm">{item.name}</p><p className="text-xs text-slate-400">{item.sku}</p></div></div></td><td className="text-center font-bold text-slate-600">{item.quantity}</td><td className="text-center"><span className={`font-bold px-2 py-1 rounded ${isComplete ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'}`}>{item.scannedQty || 0}</span></td><td className="text-center">{isComplete ? <CheckCircle size={18} className="text-green-500 mx-auto"/> : <span className="text-xs text-orange-500">ขาด {item.quantity - (item.scannedQty || 0)}</span>}</td></tr>); })}</tbody></table></div><div className="p-4 border-t bg-slate-50 shadow-[0_-5px_15px_rgba(0,0,0,0.05)]"><div className="flex justify-between items-center mb-4"><span className="text-sm font-medium">ความคืบหน้าการตรวจนับ</span><span className="font-bold text-blue-600">{selectedTransfer.items.filter(i => i.scannedQty === i.quantity).length} / {selectedTransfer.items.length} รายการ</span></div><button onClick={() => handleReceiveTransfer(selectedTransfer.id, selectedTransfer.items)} className="w-full bg-green-600 text-white py-3 rounded-lg font-bold hover:bg-green-700 shadow-lg">ยืนยันรับสินค้าเข้าคลังสาขา</button></div></div>); } return (<div className="space-y-4"><h2 className="text-2xl font-bold text-slate-800">รับสินค้าเข้าสาขา (Receive)</h2>{myTransfers.length === 0 ? (<div className="p-10 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-400"><Truck size={48} className="mx-auto mb-2 opacity-20"/><p>ไม่มีรายการสินค้าส่งมาที่สาขานี้</p></div>) : (myTransfers.map(t => (<div key={t.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex justify-between items-center hover:border-blue-400 transition-all cursor-pointer" onClick={() => handleTransferClick(t)}><div className="flex items-center gap-4"><div className="p-3 bg-blue-50 text-blue-600 rounded-full"><Truck size={24}/></div><div><h4 className="font-bold text-slate-800">จาก: {t.fromBranch}</h4><p className="text-sm text-slate-500">ส่งเมื่อ: {new Date(t.createdAt?.seconds * 1000).toLocaleString('th-TH')}</p><div className="mt-1 flex gap-2 text-xs"><span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">{t.totalItems} รายการ</span><span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">รวม {t.totalQuantity} ชิ้น</span><span className={`px-2 py-0.5 rounded ${TRANSFER_STATUS[t.status]?.color}`}>{TRANSFER_STATUS[t.status]?.label}</span></div></div></div><div className="flex items-center gap-2"><span className="text-sm font-bold text-blue-600 mr-2 hidden md:inline">แตะเพื่อตรวจนับ</span><ChevronRight size={20} className="text-slate-300"/></div></div>)))}</div>); };

  const NewRequestView = () => { 
    const [searchTerm, setSearchTerm] = useState(''); 
    const [collapsedGroups, setCollapsedGroups] = useState({});
    
    const initialTeam = loggedInUser.role === 'requester' ? loggedInUser.team : '';
    useEffect(() => {
        if(loggedInUser.role === 'requester' && !reqTeam) {
            setReqTeam(loggedInUser.team);
        }
    }, [loggedInUser]);

    const teamOptions = useMemo(() => {
        return [...new Set(dbUsers.filter(u => u.branch === loggedInUser.branch).map(u => u.team).filter(Boolean))];
    }, [dbUsers, loggedInUser.branch]);

    const shelfItems = useMemo(() => {
        if(!loggedInUser.branch) return [];
        const stockMap = {};
        
        transfers.forEach(t => {
            if (t.toBranch === loggedInUser.branch && (t.status === 'RECEIVED' || t.status === 'DISCREPANCY')) {
                t.items.forEach(item => {
                   const qty = item.scannedQty !== undefined ? item.scannedQty : item.quantity;
                   if (!stockMap[item.id]) stockMap[item.id] = { ...item, stock: 0 };
                   stockMap[item.id].stock += parseInt(qty || 0);
                });
            }
            if (t.fromBranch === loggedInUser.branch && t.type === 'inter_branch' && (t.status === 'IN_TRANSIT' || t.status === 'RECEIVED')) {
                t.items.forEach(item => {
                    if (!stockMap[item.id]) stockMap[item.id] = { ...item, stock: 0 };
                    stockMap[item.id].stock -= parseInt(item.quantity || 0);
                });
            }
        });

        transactions.forEach(t => {
             if (t.requesterBranch === loggedInUser.branch) {
                if (!stockMap[t.itemId]) stockMap[t.itemId] = { id: t.itemId, name: t.itemName, sku: t.itemSku, unit: t.itemUnit, imageUrl: null, stock: 0 };
                
                if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) {
                    stockMap[t.itemId].stock -= parseInt(t.quantity || 0);
                } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) {
                    stockMap[t.itemId].stock += parseInt(t.quantity || 0);
                }
             }
        });
        return Object.values(stockMap).filter(i => i.stock > 0);
    }, [transfers, transactions, loggedInUser.branch]);

    const heldItems = useMemo(() => {
        if (!loggedInUser.branch || !reqTeam) return [];
        return getTeamStock(loggedInUser.branch, reqTeam);
    }, [transactions, loggedInUser.branch, reqTeam]);

    const currentList = reqType === 'return' ? heldItems : shelfItems;

    const filteredItems = currentList.filter(i => i.name?.toLowerCase().includes(searchTerm.toLowerCase()) || (i.sku && i.sku.toLowerCase().includes(searchTerm.toLowerCase()))); 
    const groupedItems = groupByCategory(filteredItems);

    const toggleGroup = (group) => {
        setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }));
    };

    const addToCart = (item) => { 
        if(!reqTeam) {
            showNotification('กรุณาเลือกทีม/แผนกก่อน', 'warning');
            return;
        }

        const hasPending = transactions.some(t => 
            t.itemId === item.id && 
            t.status === 'PENDING' && 
            t.requesterTeam === reqTeam && 
            t.type === reqType
        );

        if(hasPending) {
            showNotification(`สินค้า ${item.name} มีรายการที่กำลังรออนุมัติอยู่ ไม่สามารถทำรายการซ้ำได้`, 'error');
            return;
        }

        setReqCart(prev => { 
            const ex = prev.find(x => x.id === item.id); 
            if (ex) { 
                if (ex.quantity >= item.stock) {
                      showNotification('เกินจำนวนที่มี', 'error');
                      return prev;
                }
                return prev.map(x => x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x); 
            } 
            return [...prev, { ...item, quantity: 1 }]; 
        }); 
        showNotification(`เพิ่ม ${item.name}`);
    }; 
    
    const updateQty = (id, delta) => setReqCart(prev => prev.map(i => i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)); 
    
    const handleKeyDown = (e) => { 
        if(e.key==='Enter' && searchTerm){ 
            const term = searchTerm.toLowerCase().trim();
            const ex = currentList.find(i=>i.sku?.toLowerCase().trim() === term || i.name?.toLowerCase().trim() === term); 
            if(ex){ addToCart(ex); setSearchTerm(''); return;} 
            if(filteredItems.length===1){ addToCart(filteredItems[0]); setSearchTerm('');} 
            else if(filteredItems.length===0){ showNotification('ไม่พบสินค้า','error'); setSearchTerm('');} 
        } 
    }; 

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-100px)]">
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
                <div className="p-4 border-b bg-slate-50 flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                        <h3 className="font-bold text-slate-700 flex items-center gap-2"><Store/> {reqType === 'borrow' ? 'เบิกของ (ในสโตร์)' : `คืนของ (ทีม ${reqTeam || '-'})`}</h3>
                        {reqType === 'return' && <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-bold">แสดงรายการที่ทีมถืออยู่</span>}
                    </div>
                    
                    <div className="flex gap-2 items-center bg-white border-2 border-blue-100 p-2 rounded-lg focus-within:border-blue-400 transition-colors">
                        <ScanBarcode className="text-blue-500"/>
                        <input autoFocus className="flex-1 bg-transparent outline-none" placeholder="สแกนบาร์โค้ด หรือ ค้นหาชื่อสินค้า..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} onKeyDown={handleKeyDown}/>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-0 scrollbar-thin scrollbar-thumb-slate-300">
                   <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="p-3 text-sm font-semibold text-slate-600">สินค้า</th>
                                <th className="p-3 text-sm font-semibold text-slate-600 text-center">{reqType === 'return' ? 'ที่ถืออยู่' : 'คงเหลือ'}</th>
                                <th className="p-3 text-center">เลือก</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                             {Object.entries(groupedItems).map(([category, catItems]) => {
                                 const isCollapsed = collapsedGroups[category];
                                 return (
                                <React.Fragment key={category}>
                                     <tr 
                                         className="bg-slate-50/80 cursor-pointer hover:bg-slate-100/80 transition-colors"
                                         onClick={() => toggleGroup(category)}
                                      >
                                          <td colSpan="3" className="px-3 py-2 text-xs font-bold text-slate-500 uppercase tracking-wider border-y border-slate-100">
                                                  <div className="flex items-center gap-2">
                                                        {isCollapsed ? <ChevronRight size={14}/> : <ChevronDown size={14}/>}
                                                        <span>{category} ({catItems.length})</span>
                                                  </div>
                                          </td>
                                      </tr>
                                      {!isCollapsed && catItems.map(item => (
                                          <tr key={item.id} onClick={() => addToCart(item)} className="hover:bg-blue-50 cursor-pointer transition-colors active:bg-blue-100">
                                                  <td className="p-3">
                                                      <div className="flex items-center gap-3">
                                                           {item.imageUrl ? <img src={item.imageUrl} className="w-10 h-10 rounded object-cover border bg-white"/> : <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center text-slate-300"><Package size={16}/></div>}
                                                           <div>
                                                               <div className="font-medium text-sm text-slate-800">{item.name}</div>
                                                               <div className="text-xs text-slate-500">{item.sku}</div>
                                                           </div>
                                                      </div>
                                                  </td>
                                                  <td className="p-3 text-center">
                                                      <span className={`font-bold ${reqType === 'return' ? 'text-green-600' : 'text-blue-600'}`}>{item.stock}</span> <span className="text-xs text-slate-400">{item.unit}</span>
                                                  </td>
                                                  <td className="p-3 text-center">
                                                      <button className="bg-blue-600 text-white p-1.5 rounded-full shadow hover:bg-blue-700"><Plus size={16}/></button>
                                                  </td>
                                             </tr>
                                      ))}
                                </React.Fragment>
                                 );
                             })}
                             {filteredItems.length === 0 && (
                                 <tr><td colSpan="3" className="text-center py-10 text-slate-400">
                                     {reqType === 'return' ? 'ไม่พบรายการที่ทีมนี้ถืออยู่' : 'ไม่พบสินค้าในสโตร์'}
                                 </td></tr>
                             )}
                        </tbody>
                   </table>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col h-full min-h-0">
                <div className="p-4 bg-blue-600 text-white rounded-t-xl flex justify-between items-center shadow-md">
                    <h3 className="font-bold flex items-center gap-2"><ShoppingCart size={20}/> รายการที่เลือก</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 scrollbar-thin scrollbar-thumb-slate-300">
                    {reqCart.map(item => (
                        <div key={item.id} className="flex gap-3 items-center bg-white p-3 rounded-lg border border-slate-200 shadow-sm animate-in slide-in-from-right-5 fade-in">
                            <div className="flex-1">
                                <p className="font-bold text-sm line-clamp-1">{item.name}</p>
                                <p className="text-xs text-slate-500">{item.sku}</p>
                            </div>
                            <div className="flex items-center gap-2 bg-slate-100 rounded border border-slate-200 px-1">
                                <button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight className="rotate-180" size={14}/></button>
                                <span className="text-sm w-8 text-center font-bold">{item.quantity}</span>
                                <button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight size={14}/></button>
                            </div>
                            <button onClick={() => setReqCart(reqCart.filter(x=>x.id!==item.id))} className="text-red-400 hover:text-red-600 p-1"><X size={18}/></button>
                        </div>
                    ))}
                    {reqCart.length === 0 && <div className="text-center text-slate-400 mt-10">ยังไม่มีรายการ</div>}
                </div>
                <div className="p-4 border-t bg-white space-y-3 rounded-b-xl shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                    <div className="flex justify-between items-center text-sm font-bold text-slate-700">
                        <span>จำนวน: {reqCart.length} รายการ</span>
                        <span className={reqType === 'borrow' ? "text-blue-600" : "text-green-600"}>รวมทั้งหมด: {reqCart.reduce((sum, item) => sum + item.quantity, 0)} ชิ้น</span>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => { setReqType('borrow'); setReqCart([]); }} className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors ${reqType === 'borrow' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>เบิกของ</button>
                        <button onClick={() => { setReqType('return'); setReqCart([]); }} className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors ${reqType === 'return' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>คืนของ</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center gap-2"><Calendar size={12}/> วันที่</label>
                            <input type="date" className="w-full p-2 border border-slate-300 rounded-lg outline-none text-sm" value={reqDate} onChange={(e) => setReqDate(e.target.value)}/>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center gap-2"><Flag size={12}/> ทีม/แผนก</label>
                            {loggedInUser.role === 'requester' ? (
                                <div className="p-2 border border-slate-300 rounded-lg bg-slate-100 text-sm">{reqTeam}</div>
                            ) : (
                                <select className="w-full p-2 border border-slate-300 rounded-lg outline-none text-sm" value={reqTeam} onChange={(e) => { setReqTeam(e.target.value); setReqCart([]); }}>
                                    <option value="">-- เลือกทีม --</option>
                                    {teamOptions.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            )}
                        </div>
                    </div>
                    <textarea className="w-full p-2 border rounded-lg text-sm h-16 resize-none focus:ring-2 focus:ring-blue-100 outline-none" placeholder="เหตุผล..." value={reqReason} onChange={e => setReqReason(e.target.value)}></textarea>
                    <button onClick={() => handleBatchRequest(reqCart, reqType, reqReason, reqDate, reqTeam)} disabled={reqCart.length === 0 || !reqTeam} className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold hover:bg-slate-900 disabled:opacity-50 shadow-lg">ยืนยันรายการ</button>
                </div>
            </div>
        </div>
    ); 
  };

  const TransferOutView = () => { 
    const [dest, setDest] = useState(''); 
    const [searchTerm, setSearchTerm] = useState(''); 
    const [scanInput, setScanInput] = useState('');
    const scanInputRef = useRef(null);
    
    const filteredItems = items
        .filter(i => i.name?.toLowerCase().includes(searchTerm.toLowerCase()) || (i.sku && i.sku.toLowerCase().includes(searchTerm.toLowerCase())))
        .filter(i => i.stock > 0);
    const groupedItems = groupByCategory(filteredItems);

    const addToTransfer = (item) => { 
        setReqCart(prev => { 
            const ex = prev.find(x => x.id === item.id); 
            if(ex) {
                if(ex.quantity >= item.stock) {
                    showNotification('เกินจำนวนสต็อก HQ', 'error');
                    return prev;
                }
                return prev.map(x => x.id === item.id ? {...x, quantity: x.quantity + 1} : x); 
            }
            return [...prev, {...item, quantity: 1, scannedQty: 0}]; 
        }); 
        showNotification(`เพิ่ม ${item.name}`); 
    }; 

    const handleScan = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault(); 
            const val = e.currentTarget.value.trim(); 
            if (!val) return;

            const scannedText = val.toLowerCase();
            const foundItem = items.find(i => 
                (i.sku && i.sku.toString().toLowerCase().trim() === scannedText) || 
                (i.name && i.name.toString().toLowerCase().trim() === scannedText)
            );

            if (foundItem) {
                if (foundItem.stock > 0) {
                    addToTransfer(foundItem);
                    setScanInput(''); 
                } else {
                    showNotification(`สินค้า ${foundItem.name} หมดสต็อก`, 'error');
                    setScanInput('');
                }
            } else {
                showNotification('ไม่พบสินค้า หรือรหัสไม่ถูกต้อง', 'error');
                setScanInput('');
            }
        }
    };

    const updateQty = (id, delta) => setReqCart(prev => prev.map(i => i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)); 
    const branches = [...new Set(dbUsers.map(u => u.branch).filter(b => b && b !== 'HQ' && b !== 'HQ Main'))]; 
    
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-100px)]">
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
                <div className="p-4 border-b bg-slate-50 flex flex-col gap-2">
                    <h3 className="font-bold flex items-center gap-2 text-slate-700"><Truck/> เลือกสินค้าส่งออกจากคลังใหญ่ (HQ)</h3>
                    
                    <div className="flex gap-2 items-center bg-white border-2 border-blue-100 p-2 rounded-lg focus-within:border-blue-400 transition-colors">
                        <ScanBarcode className="text-blue-500"/>
                        <input 
                            ref={scanInputRef}
                            autoFocus
                            className="flex-1 outline-none" 
                            placeholder="ยิงบาร์โค้ดเพื่อเพิ่มสินค้า..." 
                            value={scanInput} 
                            onChange={e => setScanInput(e.target.value)}
                            onKeyDown={handleScan}
                        />
                    </div>

                    <div className="flex gap-2 items-center bg-white border p-2 rounded-lg">
                        <Search className="text-slate-400"/>
                        <input className="flex-1 outline-none" placeholder="ค้นหาชื่อสินค้า..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-0 scrollbar-thin scrollbar-thumb-slate-300">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10 shadow-sm"><tr><th className="p-3 text-sm font-semibold text-slate-600">สินค้า</th><th className="p-3 text-sm font-semibold text-slate-600 text-center">HQ Stock</th><th className="p-3 text-center">เลือก</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                            {Object.entries(groupedItems).map(([category, catItems]) => (
                                <React.Fragment key={category}>
                                    <tr className="bg-slate-50/80"><td colSpan="3" className="px-3 py-2 text-xs font-bold text-slate-500 uppercase">{category}</td></tr>
                                    {catItems.map(item => (
                                        <tr key={item.id} onClick={() => addToTransfer(item)} className="hover:bg-blue-50 cursor-pointer">
                                            <td className="p-3"><div className="font-medium text-sm">{item.name}</div><div className="text-xs text-slate-500">{item.sku}</div></td>
                                            <td className="p-3 text-center font-bold text-green-600">{item.stock}</td>
                                            <td className="p-3 text-center"><button className="bg-blue-600 text-white p-1 rounded-full"><Plus size={16}/></button></td>
                                        </tr>
                                    ))}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col h-full min-h-0">
                <div className="p-4 bg-slate-800 text-white rounded-t-xl shadow-md"><h3 className="font-bold flex items-center gap-2"><Truck size={20}/> รายการโอนย้าย</h3></div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 scrollbar-thin scrollbar-thumb-slate-300">
                    {reqCart.map(item => (
                        <div key={item.id} className="flex gap-3 items-center bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                            <div className="flex-1">
                                <p className="font-bold text-sm line-clamp-1">{item.name}</p>
                                <p className="text-xs text-slate-500">{item.sku}</p>
                            </div>
                            <div className="flex items-center gap-1"><button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight className="rotate-180" size={14}/></button><span className="font-bold w-6 text-center">{item.quantity}</span><button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight size={14}/></button></div>
                            <button onClick={() => setReqCart(reqCart.filter(x => x.id !== item.id))} className="text-red-400 p-1"><X size={16}/></button>
                        </div>
                    ))}
                </div>
                <div className="p-4 border-t bg-white space-y-3 rounded-b-xl shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                    <div className="flex justify-between items-center text-sm font-bold text-slate-700">
                        <span>จำนวน: {reqCart.length} รายการ</span>
                        <span className="text-blue-600">รวมทั้งหมด: {reqCart.reduce((sum, item) => sum + item.quantity, 0)} ชิ้น</span>
                    </div>
                    <div><label className="block text-xs font-bold text-slate-500 mb-1">ส่งไปยังสาขา</label><select className="w-full p-2 border rounded-lg bg-slate-50" value={dest} onChange={e => setDest(e.target.value)}><option value="">-- เลือกสาขา --</option>{branches.map(b => <option key={b} value={b}>{b}</option>)}</select></div>
                    <button onClick={() => handleCreateTransfer(dest, reqCart)} disabled={reqCart.length === 0 || !dest} className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50">ยืนยันการโอนสินค้า</button>
                </div>
            </div>
        </div>
    ); 
  };

  const InterBranchView = () => {
      const [dest, setDest] = useState('');
      const [searchTerm, setSearchTerm] = useState('');
      
      const myBranchItems = useMemo(() => {
          if(!loggedInUser.branch) return [];
          const stockMap = {};
          
          transfers.forEach(t => {
              if (t.toBranch === loggedInUser.branch && (t.status === 'RECEIVED' || t.status === 'DISCREPANCY')) {
                  t.items.forEach(item => {
                      if (!stockMap[item.id]) stockMap[item.id] = { ...item, stock: 0 };
                      stockMap[item.id].stock += parseInt(item.scannedQty || item.quantity || 0);
                  });
              }
              if (t.fromBranch === loggedInUser.branch && t.type === 'inter_branch' && (t.status === 'IN_TRANSIT' || t.status === 'RECEIVED')) {
                  t.items.forEach(item => {
                      if (!stockMap[item.id]) stockMap[item.id] = { ...item, stock: 0 };
                      stockMap[item.id].stock -= parseInt(item.quantity || 0);
                  });
              }
          });

          transactions.forEach(t => {
               if (t.requesterBranch === loggedInUser.branch) {
                  if (!stockMap[t.itemId]) stockMap[t.itemId] = { id: t.itemId, name: t.itemName, sku: t.itemSku, unit: t.itemUnit, imageUrl: null, stock: 0 };
                  if (t.type === 'borrow' && (t.status === 'ISSUED' || t.status === 'COMPLETED')) {
                      stockMap[t.itemId].stock -= parseInt(t.quantity || 0);
                  } else if (t.type === 'return' && (t.status === 'RETURNED' || t.status === 'COMPLETED')) {
                      stockMap[t.itemId].stock += parseInt(t.quantity || 0);
                  }
               }
          });
          return Object.values(stockMap).filter(i => i.stock > 0);
      }, [transfers, transactions, loggedInUser.branch]);

      const filteredItems = myBranchItems.filter(i => i.name?.toLowerCase().includes(searchTerm.toLowerCase()));
      const addToTransfer = (item) => { 
          setReqCart(prev => { 
              const ex = prev.find(x => x.id === item.id); 
              if(ex) {
                  if(ex.quantity >= item.stock) { showNotification('เกินจำนวนที่มี', 'error'); return prev; }
                  return prev.map(x => x.id === item.id ? {...x, quantity: x.quantity + 1} : x); 
              }
              return [...prev, {...item, quantity: 1, scannedQty: 0}]; 
          }); 
      };
      
      const updateQty = (id, delta) => setReqCart(prev => prev.map(i => i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)); 
      const branches = [...new Set(dbUsers.map(u => u.branch).filter(b => b && b !== 'HQ' && b !== 'HQ Main' && b !== loggedInUser.branch))]; 
      
      const pendingTransfers = transfers.filter(t => t.type === 'inter_branch' && t.status === 'WAITING_APPROVAL');

      return (
        <div className="space-y-6">
            {loggedInUser.role === 'storekeeper' ? (
                <div>
                      <h2 className="text-2xl font-bold mb-4">อนุมัติการโอนระหว่างสาขา</h2>
                      {pendingTransfers.length === 0 ? <div className="text-slate-400">ไม่มีรายการรออนุมัติ</div> : 
                      pendingTransfers.map(t => (
                          <div key={t.id} className="bg-white p-4 rounded-lg shadow border mb-4">
                              <div className="flex justify-between items-start">
                                  <div>
                                      <h4 className="font-bold">{t.fromBranch} <ArrowRightLeft size={16} className="inline"/> {t.toBranch}</h4>
                                      <p className="text-sm text-slate-500">ผู้ขอ: {t.senderName}</p>
                                      <div className="mt-2 text-sm bg-slate-50 p-2 rounded">
                                          {t.items.map(i => <div key={i.id}>• {i.name} x {i.quantity}</div>)}
                                      </div>
                                  </div>
                                  <div className="flex gap-2">
                                      <button onClick={() => handleApproveInterBranch(t)} className="bg-green-600 text-white px-4 py-2 rounded">อนุมัติ</button>
                                      <button onClick={() => handleRejectInterBranch(t)} className="bg-red-600 text-white px-4 py-2 rounded">ไม่อนุมัติ</button>
                                  </div>
                              </div>
                          </div>
                      ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-100px)]">
                    <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden min-h-0">
                        <div className="p-4 border-b bg-slate-50 flex flex-col gap-2">
                            <h3 className="font-bold flex items-center gap-2 text-slate-700"><Shuffle/> เลือกสินค้าที่จะโอนไปสาขาอื่น</h3>
                            <div className="flex gap-2 items-center bg-white border p-2 rounded-lg">
                                <Search className="text-slate-400"/>
                                <input className="flex-1 outline-none" placeholder="ค้นหา..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-0 scrollbar-thin">
                            {filteredItems.map(item => (
                                <div key={item.id} onClick={() => addToTransfer(item)} className="p-3 border-b hover:bg-slate-50 cursor-pointer flex justify-between items-center">
                                    <div><p className="font-bold text-sm">{item.name}</p><p className="text-xs text-slate-500">{item.sku}</p></div>
                                    <div className="font-bold text-blue-600">{item.stock}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col h-full min-h-0">
                        <div className="p-4 bg-orange-600 text-white rounded-t-xl shadow-md"><h3 className="font-bold flex items-center gap-2"><Shuffle size={20}/> รายการโอน</h3></div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 scrollbar-thin scrollbar-thumb-slate-300">
                             {reqCart.map(item => (
                                <div key={item.id} className="flex gap-3 items-center bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                                    <div className="flex-1"><p className="font-bold text-sm line-clamp-1">{item.name}</p></div>
                                    <div className="flex items-center gap-1"><button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight className="rotate-180" size={14}/></button><span className="font-bold w-6 text-center">{item.quantity}</span><button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-slate-200 rounded"><ChevronRight size={14}/></button></div>
                                    <button onClick={() => setReqCart(reqCart.filter(x => x.id !== item.id))} className="text-red-400 p-1"><X size={16}/></button>
                                </div>
                            ))}
                        </div>
                        <div className="p-4 border-t bg-white space-y-3 rounded-b-xl shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
                            <div className="flex justify-between items-center text-sm font-bold text-slate-700">
                                <span>จำนวน: {reqCart.length} รายการ</span>
                                <span className="text-orange-600">รวมทั้งหมด: {reqCart.reduce((sum, item) => sum + item.quantity, 0)} ชิ้น</span>
                            </div>
                            <div><label className="block text-xs font-bold text-slate-500 mb-1">สาขาปลายทาง</label><select className="w-full p-2 border rounded-lg bg-slate-50" value={dest} onChange={e => setDest(e.target.value)}><option value="">-- เลือกสาขา --</option>{branches.map(b => <option key={b} value={b}>{b}</option>)}</select></div>
                            <button onClick={() => handleCreateTransfer(dest, reqCart, 'inter_branch')} disabled={reqCart.length === 0 || !dest} className="w-full bg-orange-600 text-white py-3 rounded-lg font-bold hover:bg-orange-700 disabled:opacity-50">แจ้งโอนสินค้า (รออนุมัติ)</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
      );
  };
  
  const TransactionList = ({ filterStatus = null, adminMode = false }) => { 
    const initialBranch = (loggedInUser.role === 'approver') ? loggedInUser.branch : '';
    const [filters, setFilters] = useState({ date: '', branch: initialBranch, team: '' });
    const [collapsedGroups, setCollapsedGroups] = useState({});

    let list = transactions; 
    if(filterStatus) list = list.filter(t => t.status === filterStatus);
    
    if (loggedInUser.role === 'approver') {
        list = list.filter(t => t.requesterBranch === loggedInUser.branch);
    }

    if(!adminMode) list = list.filter(t => t.requesterId === loggedInUser.id);
    if(filters.date) list = list.filter(t => (t.transactionDate || '').includes(filters.date));
    if(filters.branch) list = list.filter(t => t.requesterBranch === filters.branch);
    if(filters.team) list = list.filter(t => t.requesterTeam === filters.team);
    
    let groupedList = {};
    if (adminMode) {
        groupedList = groupByTeam(list);
    } else {
        // Group by status for user's own requests
        groupedList = list.reduce((acc, item) => {
            const statusLabel = STATUS[item.status]?.label || item.status;
            if(!acc[statusLabel]) acc[statusLabel] = [];
            acc[statusLabel].push(item);
            return acc;
        }, {});
    }

    const toggleGroup = (group) => setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] }));

    const uniqueBranches = [...new Set(transactions.map(t => t.requesterBranch).filter(Boolean))];
    const uniqueTeams = [...new Set(transactions.map(t => t.requesterTeam).filter(Boolean))];

    const handleApproveGroup = async (groupName, groupItems) => {
        const pendingItems = groupItems.filter(t => t.status === 'PENDING');
        if (pendingItems.length === 0) return;

        setConfirmDialog({
            isOpen: true,
            title: 'ยืนยันการอนุมัติทั้งหมด',
            message: `คุณต้องการอนุมัติรายการที่รออยู่ทั้งหมดของกลุ่ม: ${groupName} (จำนวน ${pendingItems.length} รายการ) ใช่หรือไม่?`,
            onConfirm: async () => {
                try {
                    const batch = writeBatch(db);
                    pendingItems.forEach(t => {
                        const ref = doc(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions', t.id);
                        
                        if (t.type === 'team_transfer_request') {
                             batch.update(ref, { status: 'COMPLETED', approvedAt: serverTimestamp() });
                             const outRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
                             batch.set(outRef, {
                                 itemId: t.itemId, itemName: t.itemName, itemSku: t.itemSku, itemUnit: t.itemUnit || 'ชิ้น',
                                 quantity: t.quantity,
                                 type: 'transfer_team_out', status: 'COMPLETED',
                                 requesterId: t.requesterId, requesterName: t.requesterName,
                                 requesterBranch: t.requesterBranch, requesterTeam: t.requesterTeam,
                                 reason: `โอนออกไปทีม: ${t.targetTeam}`,
                                 transactionDate: t.transactionDate, timestamp: serverTimestamp()
                             });
                             const inRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_transactions'));
                             batch.set(inRef, {
                                 itemId: t.itemId, itemName: t.itemName, itemSku: t.itemSku, itemUnit: t.itemUnit || 'ชิ้น',
                                 quantity: t.quantity,
                                 type: 'transfer_team_in', status: 'COMPLETED',
                                 requesterId: t.requesterId, requesterName: t.requesterName,
                                 requesterBranch: t.requesterBranch, requesterTeam: t.targetTeam,
                                 reason: `รับโอนจากทีม: ${t.requesterTeam}`,
                                 transactionDate: t.transactionDate, timestamp: serverTimestamp()
                             });
                        } 
                        else if (t.type === 'borrow') {
                             batch.update(ref, { status: 'ISSUED', approvedAt: serverTimestamp() });
                        }
                        else if (t.type === 'return') {
                             batch.update(ref, { status: 'RETURNED', approvedAt: serverTimestamp() });
                        }
                        else {
                             batch.update(ref, { status: 'APPROVED', approvedAt: serverTimestamp() });
                        }
                    });
                    await batch.commit();
                    showNotification(`อนุมัติทั้งหมด ${pendingItems.length} รายการ สำเร็จ`);
                } catch (e) {
                    showNotification('เกิดข้อผิดพลาดในการอนุมัติ: ' + e.message, 'error');
                }
            }
        });
    };

    return (
      <div className="space-y-4">
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap gap-2 items-center text-sm shadow-sm justify-between">
              <div className="flex gap-2 items-center flex-wrap">
                <Filter size={16} className="text-slate-400 mr-1"/><span className="font-bold text-slate-600 mr-2">ตัวกรอง:</span>
                <input type="date" className="p-1.5 border rounded text-slate-600 outline-none" value={filters.date} onChange={e => setFilters({...filters, date: e.target.value})} />
                
                {loggedInUser.role !== 'approver' && (
                    <select className="p-1.5 border rounded text-slate-600 outline-none" value={filters.branch} onChange={e => setFilters({...filters, branch: e.target.value})}><option value="">ทุกสาขา</option>{uniqueBranches.map(b => <option key={b} value={b}>{b}</option>)}</select>
                )}
                
                <select className="p-1.5 border rounded text-slate-600 outline-none" value={filters.team} onChange={e => setFilters({...filters, team: e.target.value})}><option value="">ทุกทีม</option>{uniqueTeams.map(t => <option key={t} value={t}>{t}</option>)}</select>
                
                {(filters.date || filters.branch || filters.team) && (<button onClick={() => setFilters({ date: '', branch: loggedInUser.role === 'approver' ? loggedInUser.branch : '', team: '' })} className="ml-auto text-xs text-red-500 hover:underline">ล้างตัวกรอง</button>)}
              </div>
          </div>

          {Object.entries(groupedList).map(([groupName, items]) => {
              const isCollapsed = collapsedGroups[groupName];
              const hasPending = items.some(t => t.status === 'PENDING');
              return (
                <div key={groupName} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div onClick={() => toggleGroup(groupName)} className="bg-slate-50 px-4 py-3 flex justify-between items-center cursor-pointer hover:bg-slate-100 transition-colors">
                        <h3 className="font-bold text-slate-700 flex items-center gap-2 flex-1">
                            {isCollapsed ? <ChevronRight size={18}/> : <ChevronDown size={18}/>}
                            {groupName} 
                            <span className="text-xs font-normal bg-white border px-2 py-0.5 rounded-full text-slate-500">{items.length} รายการ</span>
                        </h3>
                        {/* Show Approve All button only if Admin mode and there are pending items */}
                        {adminMode && hasPending && (
                            <button 
                                onClick={(e) => { e.stopPropagation(); handleApproveGroup(groupName, items); }} 
                                className="bg-green-600 text-white px-3 py-1.5 rounded flex items-center gap-1 hover:bg-green-700 font-bold text-xs shadow-sm z-10"
                            >
                                <CheckSquare size={14}/> อนุมัติทั้งหมด
                            </button>
                        )}
                    </div>
                    
                    {!isCollapsed && (
                        <div className="divide-y divide-slate-100">
                            {items.map(t => (
                                <div key={t.id} className="p-4 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center hover:bg-slate-50">
                                    <div className="flex items-start gap-3">
                                        <div className={`p-3 rounded-full ${t.type === 'borrow' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                                            {t.type === 'borrow' ? <LogOut size={20}/> : <ArrowRightLeft size={20}/>}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className={`font-bold ${t.type === 'borrow' ? 'text-blue-700' : 'text-green-700'}`}>
                                                    {t.type === 'borrow' ? 'เบิก' : t.type === 'return' ? 'คืน' : t.type === 'team_transfer_request' ? 'โอนทีม' : t.type} {t.itemName}
                                                </span>
                                                <span className="bg-slate-100 px-2 py-0.5 rounded text-xs text-slate-600">x{t.quantity} {t.itemUnit}</span>
                                            </div>
                                            <span className="text-xs text-slate-400 block mt-0.5 font-mono">{t.itemSku || '-'}</span>
                                            
                                            <p className="text-sm text-slate-500 mt-1">{t.reason || '-'}</p>
                                            <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                                                <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded border border-slate-100"><User size={12}/> {t.requesterName}</span>
                                                <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded border border-slate-100"><Flag size={12}/> {t.requesterTeam || '-'}</span>
                                                <span className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded border border-slate-100"><Clock size={12}/> {t.transactionDate || new Date(t.timestamp?.seconds * 1000).toLocaleDateString('th-TH')}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 self-end md:self-center">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${STATUS[t.status]?.color || 'bg-gray-100'}`}>
                                            {STATUS[t.status]?.icon && React.createElement(STATUS[t.status].icon, { size: 12 })} {STATUS[t.status]?.label || t.status}
                                        </span>
                                        {loggedInUser.role === 'approver' && t.status === 'PENDING' && (
                                            <div className="flex gap-1">
                                                <button onClick={() => handleApproval(t.id, true, t)} className="bg-green-600 text-white p-2 rounded hover:bg-green-700" title="อนุมัติและจบงาน"><Check size={16}/></button>
                                                <button onClick={() => handleApproval(t.id, false, t)} className="bg-red-600 text-white p-2 rounded hover:bg-red-700"><X size={16}/></button>
                                            </div>
                                        )}
                                        {loggedInUser.role === 'storekeeper' && t.status === 'APPROVED' && (
                                            <button onClick={() => handleProcessTransaction(t)} className="bg-blue-600 text-white px-3 py-1.5 rounded text-sm hover:bg-blue-700">Force Complete</button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
              );
          })}
          {list.length === 0 && <div className="text-center py-10 text-slate-400">ไม่พบรายการ</div>}
      </div>
    ); 
  };

  const UserManagementView = () => { 
      const [isEditing, setIsEditing] = useState(false); 
      const [editUser, setEditUser] = useState({ role: 'requester' }); 
      
      const handleSubmit = (e) => { e.preventDefault(); handleUpsertUser(editUser); setIsEditing(false); setEditUser({ role: 'requester' }); }; 
      
      const handleExportUsers = () => {
          const dataToExport = dbUsers.map(u => ({
              'ชื่อ-นามสกุล': u.name,
              'แผนก/ตำแหน่ง': u.department,
              'สาขา': u.branch || '',
              'ทีม': u.team || '',
              'สิทธิ์การใช้งาน': ROLES[u.role?.toUpperCase()]?.label || u.role,
              'รหัส PIN': u.pin,
              'LINE UserID': u.lineUserId || ''
          }));
          exportToCSV(dataToExport, 'รายชื่อผู้ใช้งานระบบ');
      };

      const handleImportUsersCSV = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = async (event) => {
              const text = event.target.result;
              const lines = text.split('\n');
              const batch = writeBatch(db);
              let count = 0;
              for (let i = 1; i < lines.length; i++) {
                  const line = lines[i].trim();
                  if (!line) continue;
                  
                  const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
                  if (cols.length >= 1 && cols[0]) {
                      const newUserRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'users'));
                      
                      let roleId = 'requester';
                      const roleLabel = cols[4];
                      if(roleLabel) {
                          if(roleLabel.includes('HQ') || roleLabel.includes('คลัง')) roleId = 'storekeeper';
                          else if(roleLabel.includes('หัวหน้า') || roleLabel.includes('อนุมัติ')) roleId = 'approver';
                      }

                      batch.set(newUserRef, {
                          name: cols[0],
                          department: cols[1] || '',
                          branch: cols[2] || '',
                          team: cols[3] || '',
                          role: roleId,
                          pin: cols[5] || '0000',
                          lineUserId: cols[6] || '',
                          createdAt: serverTimestamp()
                      });
                      count++;
                  }
              }
              if (count > 0) {
                  await batch.commit();
                  showNotification(`นำเข้าผู้ใช้งานสำเร็จ ${count} รายการ`);
              } else {
                  showNotification('ไม่พบข้อมูลในไฟล์', 'error');
              }
              e.target.value = null; 
          };
          reader.readAsText(file);
      };

      return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h2 className="text-2xl font-bold text-slate-800">จัดการรายชื่อผู้ใช้งาน</h2>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <button onClick={handleExportUsers} className="bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 whitespace-nowrap"><FileDown size={18}/> Export CSV</button>
                    <label className="bg-slate-700 text-white px-3 py-2 rounded-lg flex items-center gap-2 cursor-pointer hover:bg-slate-800 whitespace-nowrap"><FileUp size={18}/> <span className="hidden md:inline">นำเข้า CSV</span><input type="file" accept=".csv" className="hidden" onChange={handleImportUsersCSV}/></label>
                    <button onClick={() => { setEditUser({ role: 'requester' }); setIsEditing(true); }} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 whitespace-nowrap">
                        <Plus size={18} /> เพิ่มพนักงาน
                    </button>
                </div>
            </div>
            {isEditing && (
                <div className="bg-white border border-blue-200 p-6 rounded-xl shadow-lg mb-6 animate-in fade-in">
                    <h3 className="font-bold mb-4 text-blue-800 flex items-center gap-2"><User size={20}/> {editUser.id ? 'แก้ไขข้อมูล' : 'เพิ่มพนักงานใหม่'}</h3>
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="col-span-2 md:col-span-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">ชื่อ-นามสกุล</label>
                            <input required className="input-field w-full p-2 border rounded" value={editUser.name || ''} onChange={e => setEditUser({...editUser, name: e.target.value})} placeholder="เช่น สมชาย ใจดี"/>
                        </div>
                        
                        <div className="col-span-2 md:col-span-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">แผนก/ตำแหน่ง</label>
                            <input required className="input-field w-full p-2 border rounded" value={editUser.department || ''} onChange={e => setEditUser({...editUser, department: e.target.value})} placeholder="เช่น ช่างซ่อมบำรุง"/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><MapPin size={14}/> สาขา</label>
                            <input className="input-field w-full p-2 border rounded" value={editUser.branch || ''} onChange={e => setEditUser({...editUser, branch: e.target.value})} placeholder="เช่น สาขาลาดพร้าว"/>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><Flag size={14}/> ทีม</label>
                            <input className="input-field w-full p-2 border rounded" value={editUser.team || ''} onChange={e => setEditUser({...editUser, team: e.target.value})} placeholder="เช่น ทีมขาย A"/>
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">สิทธิ์การใช้งาน</label>
                            <select className="input-field w-full p-2 border rounded" value={editUser.role} onChange={e => setEditUser({...editUser, role: e.target.value})}>
                                {Object.values(ROLES).map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">รหัส PIN (สำหรับ Login)</label>
                            <input required className="input-field w-full p-2 border rounded" maxLength="6" value={editUser.pin || ''} onChange={e => setEditUser({...editUser, pin: e.target.value})} placeholder="ตั้งรหัส 4-6 หลัก"/>
                        </div>

                        <div className="col-span-2">
                            <label className="block text-sm font-bold text-green-600 mb-1 flex items-center gap-1"><MessageCircle size={14}/> LINE UserID (สำหรับการแจ้งเตือน)</label>
                            <input className="input-field w-full p-2 border rounded bg-green-50 focus:ring-green-500 font-mono text-sm" value={editUser.lineUserId || ''} onChange={e => setEditUser({...editUser, lineUserId: e.target.value})} placeholder="Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"/>
                            <p className="text-xs text-slate-400 mt-1">* ระบุ User ID ของพนักงานเพื่อให้ระบบส่งแจ้งเตือนทาง LINE (ต้องเพิ่มเพื่อนกับ Bot ก่อน)</p>
                        </div>

                        <div className="col-span-2 flex justify-end gap-2 mt-4">
                            <button type="button" onClick={() => setIsEditing(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">ยกเลิก</button>
                            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700">บันทึกข้อมูล</button>
                        </div>
                    </form>
                </div>
            )}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead className="bg-slate-50 text-slate-500 font-semibold">
                        <tr>
                            <th className="p-4">ชื่อ</th>
                            <th className="p-4">ตำแหน่ง</th>
                            <th className="p-4">สาขา/ทีม</th>
                            <th className="p-4">สิทธิ์</th>
                            <th className="p-4 text-center">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {dbUsers.map(u => (
                            <tr key={u.id} className="hover:bg-slate-50">
                                <td className="p-4 font-medium">
                                    {u.name}
                                    {u.lineUserId && <span className="ml-2 text-xs text-green-600 bg-green-100 px-1.5 py-0.5 rounded flex items-center gap-1 inline-flex"><MessageCircle size={10}/> LINE</span>}
                                </td>
                                <td className="p-4 text-slate-500">{u.department}</td>
                                <td className="p-4 text-slate-500 text-sm">{u.branch || '-'}<br/>{u.team || '-'}</td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${u.role === 'storekeeper' ? 'bg-purple-100 text-purple-700' : u.role === 'approver' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                                        {ROLES[u.role?.toUpperCase()]?.label || u.role}
                                    </span>
                                </td>
                                <td className="p-4 flex justify-center gap-2">
                                    <button onClick={() => { setEditUser(u); setIsEditing(true); }} className="p-2 text-blue-600 hover:bg-blue-50 rounded"><List size={18}/></button>
                                    <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={18}/></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      ); 
  };
  
  const InventoryView = () => { 
      const [isEditing, setIsEditing] = useState(false); 
      const [editItem, setEditItem] = useState({}); 
      const [searchTerm, setSearchTerm] = useState(''); 
      const [uploading, setUploading] = useState(false); 
      const [collapsedGroups, setCollapsedGroups] = useState({}); 
      const filteredItems = items.filter(i => i.name?.toLowerCase().includes(searchTerm.toLowerCase()) || i.sku?.toLowerCase().includes(searchTerm.toLowerCase())).filter(i => i.stock > 0); 
      const groupedItems = groupByCategory(filteredItems); 
      const toggleGroup = (group) => { setCollapsedGroups(prev => ({ ...prev, [group]: !prev[group] })); }; 
      const handleSubmit = (e) => { e.preventDefault(); handleUpsertItem(editItem); setIsEditing(false); setEditItem({}); }; 
      const handleFileChange = async (e) => { const file = e.target.files[0]; if (!file) return; setUploading(true); try { const storageRef = ref(storage, `artifacts/${appId}/public/images/${Date.now()}_${file.name}`); const snapshot = await uploadBytes(storageRef, file); const url = await getDownloadURL(snapshot.ref); setEditItem(prev => ({ ...prev, imageUrl: url })); showNotification('อัปโหลดรูปภาพสำเร็จ'); } catch (error) { showNotification('อัปโหลดไม่สำเร็จ', 'error'); } finally { setUploading(false); } }; 
      const handleImportCSV = async (e) => { const file = e.target.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = async (event) => { const text = event.target.result; const lines = text.split('\n'); const batch = writeBatch(db); let count = 0; for (let i = 1; i < lines.length; i++) { const line = lines[i].trim(); if (!line) continue; const cols = line.split(',').map(c => c.trim()); if (cols.length >= 1 && cols[0]) { const newItemRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory_items')); batch.set(newItemRef, { name: cols[0], sku: cols[1] || '', category: cols[2] || 'ทั่วไป', unit: cols[3] || 'ชิ้น', stock: parseInt(cols[4]) || 0, minStock: parseInt(cols[5]) || 5, createdAt: serverTimestamp() }); count++; } } if (count > 0) { await batch.commit(); showNotification(`นำเข้าข้อมูลสำเร็จ ${count} รายการ`); } else { showNotification('ไม่พบข้อมูลในไฟล์', 'error'); } e.target.value = null; }; reader.readAsText(file); }; 
      
      const handleExport = () => {
          const dataToExport = items.map(item => ({
              'ชื่อสินค้า': item.name,
              'รหัส (SKU)': item.sku,
              'หมวดหมู่': item.category,
              'จำนวนคงเหลือ': item.stock,
              'หน่วย': item.unit,
              'จุดสั่งซื้อ': item.minStock
          }));
          exportToCSV(dataToExport, 'สินค้าคงคลัง_HQ');
      };

      return (<div className="space-y-6"><div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4"><h2 className="text-2xl font-bold text-slate-800">คลังสินค้า (Stock HQ)</h2><div className="flex flex-wrap gap-2 w-full md:w-auto"><div className="relative flex-1 md:w-64"><Search className="absolute left-3 top-3 text-gray-400" size={18}/><input className="w-full pl-10 pr-4 py-2 border rounded-lg" placeholder="ค้นหาชื่อ, รหัส..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/></div>
      
      <button onClick={handleExport} className="bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 whitespace-nowrap"><FileDown size={18}/> Excel</button>
      
      <label className="bg-slate-700 text-white px-3 py-2 rounded-lg flex items-center gap-2 cursor-pointer hover:bg-slate-800 whitespace-nowrap"><FileUp size={18}/> <span className="hidden md:inline">นำเข้า CSV</span><input type="file" accept=".csv" className="hidden" onChange={handleImportCSV}/></label><button onClick={() => { setEditItem({}); setIsEditing(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 whitespace-nowrap"><Plus size={18}/> เพิ่มของ</button></div></div>{isEditing && (<div className="bg-white border border-blue-200 p-6 rounded-xl shadow-lg mb-6 animate-in fade-in"><h3 className="font-bold mb-4 text-blue-800 flex items-center gap-2"><Package size={20}/> {editItem.id ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}</h3><form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4"><div className="col-span-2"><label className="block text-sm font-medium mb-1 flex items-center gap-2"><ImageIcon size={16}/> รูปสินค้า (URL หรือ อัปโหลด)</label><div className="flex gap-2 items-center"><input className="flex-1 p-2 border rounded" placeholder="https://..." value={editItem.imageUrl || ''} onChange={e => setEditItem({...editItem, imageUrl: e.target.value})}/><label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-2 rounded flex items-center gap-2"><Upload size={16}/> {uploading ? 'กำลังอัปโหลด...' : 'อัปโหลด'}<input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={uploading}/></label></div>{editItem.imageUrl && <div className="mt-2"><img src={editItem.imageUrl} className="h-24 w-24 object-cover rounded border"/></div>}</div><div><label className="block text-sm font-medium mb-1">ชื่อสินค้า</label><input required className="w-full p-2 border rounded" value={editItem.name || ''} onChange={e => setEditItem({...editItem, name: e.target.value})}/></div><div><label className="block text-sm font-medium mb-1">รหัส (SKU)</label><input className="w-full p-2 border rounded" value={editItem.sku || ''} onChange={e => setEditItem({...editItem, sku: e.target.value})}/></div><div><label className="block text-sm font-medium mb-1">หมวดหมู่</label><input className="w-full p-2 border rounded" value={editItem.category || ''} onChange={e => setEditItem({...editItem, category: e.target.value})}/></div><div><label className="block text-sm font-medium mb-1">หน่วยนับ</label><input required className="w-full p-2 border rounded" placeholder="เช่น ชิ้น, อัน, ชุด" value={editItem.unit || ''} onChange={e => setEditItem({...editItem, unit: e.target.value})}/></div><div><label className="block text-sm font-medium mb-1">จำนวนคงเหลือ</label><input required type="number" className="w-full p-2 border rounded" value={editItem.stock || 0} onChange={e => setEditItem({...editItem, stock: parseInt(e.target.value)})}/></div><div><label className="block text-sm font-medium mb-1">จุดสั่งซื้อ (Minimum)</label><input type="number" className="w-full p-2 border rounded" value={editItem.minStock || 0} onChange={e => setEditItem({...editItem, minStock: parseInt(e.target.value)})}/></div><div className="col-span-2 flex justify-end gap-2 mt-4"><button type="button" onClick={() => setIsEditing(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">ยกเลิก</button><button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700">บันทึก</button></div></form></div>)}<div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-left border-collapse min-w-[600px]"><thead className="bg-slate-50 text-slate-600 font-semibold border-b"><tr><th className="p-4 w-16">#</th><th className="p-4 w-20">รูป</th><th className="p-4">สินค้า</th><th className="p-4 w-32">SKU</th><th className="p-4 w-32 text-center">คงเหลือ</th><th className="p-4 w-24 text-center">จัดการ</th></tr></thead><tbody className="divide-y divide-slate-100">{Object.entries(groupedItems).map(([category, catItems]) => { const isCollapsed = collapsedGroups[category]; return (<React.Fragment key={category}><tr className="bg-slate-100/80 cursor-pointer hover:bg-slate-200/80 transition-colors" onClick={() => toggleGroup(category)}><td colSpan="6" className="px-4 py-3 font-bold text-slate-700 text-sm border-t border-b border-slate-200"><div className="flex items-center gap-2">{isCollapsed ? <ChevronRight size={16}/> : <ChevronDown size={16}/>}<span>{category}</span><span className="ml-auto bg-white px-2 py-0.5 rounded-full text-xs border border-slate-200 text-slate-500 font-normal">{catItems.length} รายการ</span></div></td></tr>{!isCollapsed && catItems.map((item, idx) => (<tr key={item.id} className="hover:bg-slate-50 transition-colors"><td className="p-4 text-slate-400 text-sm">{idx + 1}</td><td className="p-4">{item.imageUrl ? <img src={item.imageUrl} className="w-10 h-10 rounded object-cover border bg-white"/> : <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center text-slate-300"><Package size={16}/></div>}</td><td className="p-4"><div className="font-medium text-slate-800">{item.name}</div><div className="text-xs text-slate-500">{item.category}</div></td><td className="p-4 text-sm text-slate-500">{item.sku || '-'}</td><td className="p-4 text-center"><span className={`px-2 py-1 rounded-full text-xs font-bold ${item.stock <= (item.minStock || 5) ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>{item.stock} {item.unit}</span></td><td className="p-4 flex justify-center gap-2"><button onClick={() => { setEditItem(item); setIsEditing(true); }} className="p-2 hover:bg-blue-50 text-blue-600 rounded"><List size={16}/></button><button onClick={() => handleDeleteItem(item.id)} className="p-2 hover:bg-red-50 text-red-600 rounded"><Trash2 size={16}/></button></td></tr>))}</React.Fragment>); })}</tbody></table></div></div></div>); };

  const TransferReportView = () => { 
      const [viewItemsId, setViewItemsId] = useState(null); 
      return (
      <div className="space-y-4">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><FileSpreadsheet/> รายงานการโอนย้ายสินค้า</h2>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
              <table className="w-full text-left min-w-[700px]">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b">
                      <tr>
                          <th className="p-4">วันที่</th>
                          <th className="p-4">ต้นทาง - ปลายทาง</th>
                          <th className="p-4">ผู้ส่ง - ผู้รับ</th>
                          <th className="p-4 text-center">จำนวน</th>
                          <th className="p-4 text-center">สถานะ</th>
                          <th className="p-4 text-center">รายละเอียด</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                      {transfers.map(t => (
                          <React.Fragment key={t.id}>
                              <tr className="hover:bg-slate-50 transition-colors">
                                  <td className="p-4 text-sm text-slate-500">{new Date(t.createdAt?.seconds * 1000).toLocaleDateString('th-TH')}</td>
                                  <td className="p-4">
                                      <div className="flex items-center gap-2 font-medium">{t.fromBranch} <ArrowRightLeft size={14} className="text-slate-400"/> {t.toBranch}</div>
                                  </td>
                                  <td className="p-4 text-sm text-slate-500">
                                      <div>ส่ง: {t.senderName}</div>
                                      {t.receiverName && <div>รับ: {t.receiverName}</div>}
                                  </td>
                                  <td className="p-4 text-center"><span className="font-bold">{t.totalQuantity}</span> ชิ้น</td>
                                  <td className="p-4 text-center">
                                      <span className={`px-2 py-1 rounded-full text-xs font-bold flex items-center justify-center gap-1 w-fit mx-auto ${TRANSFER_STATUS[t.status]?.color}`}>
                                          {TRANSFER_STATUS[t.status]?.icon && React.createElement(TRANSFER_STATUS[t.status].icon, { size: 12 })} {TRANSFER_STATUS[t.status]?.label || t.status}
                                      </span>
                                  </td>
                                  <td className="p-4 text-center">
                                      <button onClick={() => setViewItemsId(viewItemsId === t.id ? null : t.id)} className="text-blue-600 hover:bg-blue-50 p-2 rounded-full">
                                          <Eye size={18}/>
                                      </button>
                                  </td>
                              </tr>
                              {viewItemsId === t.id && (
                                  <tr className="bg-slate-50 animate-in fade-in">
                                      <td colSpan="6" className="p-4">
                                          <div className="bg-white border rounded-lg p-4 shadow-inner">
                                              <div className="flex justify-between items-center mb-2">
                                                  <h4 className="font-bold text-sm text-slate-700">รายการสินค้าในใบส่งของ:</h4>
                                                  
                                                  {loggedInUser.role === 'storekeeper' && (t.status === 'IN_TRANSIT' || t.status === 'WAITING_APPROVAL') && (
                                                      <button 
                                                        onClick={() => handleCancelTransfer(t)} 
                                                        className="bg-red-100 text-red-600 px-3 py-1 rounded text-xs font-bold flex items-center gap-1 hover:bg-red-200"
                                                      >
                                                          <Ban size={14}/> ยกเลิกและคืนสต็อก
                                                      </button>
                                                  )}
                                              </div>
                                              
                                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                                  {t.items.map((item, idx) => { 
                                                      const isReceived = t.status === 'RECEIVED' || t.status === 'DISCREPANCY'; 
                                                      const isComplete = (item.scannedQty || 0) === item.quantity; 
                                                      const statusColor = isReceived ? (isComplete ? 'bg-green-100 text-green-700 border-green-200' : 'bg-orange-100 text-orange-700 border-orange-200') : 'bg-slate-50 text-slate-600 border-slate-200'; 
                                                      return (
                                                          <div key={idx} className={`flex items-center justify-between text-sm p-2 border rounded ${statusColor}`}>
                                                              <div className="flex items-center gap-2 overflow-hidden">
                                                                  <div className="font-bold bg-white/50 w-6 h-6 flex items-center justify-center rounded text-xs shrink-0">{item.quantity}</div>
                                                                  <div className="truncate">{item.name} <span className="text-xs opacity-70 block md:inline md:ml-1 font-normal font-mono">({item.sku})</span></div>
                                                              </div>
                                                              {isReceived && (<div className="text-xs font-bold shrink-0">{isComplete ? 'ครบ' : `ขาด ${item.quantity - (item.scannedQty || 0)}`}</div>)}
                                                          </div>
                                                      ); 
                                                  })}
                                              </div>
                                          </div>
                                      </td>
                                  </tr>
                              )}
                          </React.Fragment>
                      ))}
                  </tbody>
              </table>
              {transfers.length === 0 && <div className="p-8 text-center text-slate-400">ไม่มีข้อมูลการโอน</div>}
          </div>
      </div>
      ); 
  };

  const ConfirmModal = () => {
    if (!confirmDialog.isOpen) return null;
    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                <div className="p-6 text-center">
                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                        <AlertCircle size={24}/>
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">{confirmDialog.title}</h3>
                    <p className="text-slate-500 mb-6 text-sm">{confirmDialog.message}</p>
                    <div className="flex gap-3">
                        <button onClick={() => setConfirmDialog({ ...confirmDialog, isOpen: false })} className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-lg font-bold hover:bg-slate-200 text-sm">ยกเลิก</button>
                        <button onClick={handleConfirmAction} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 shadow-lg text-sm">ยืนยันทำรายการ</button>
                    </div>
                </div>
            </div>
        </div>
    );
  };

  const SettingsDialog = () => {
      if (!isSettingsOpen) return null;
      return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                <div className="p-4 border-b bg-slate-50 flex justify-between items-center">
                    <h3 className="font-bold flex items-center gap-2"><Settings size={20}/> ตั้งค่าระบบ</h3>
                    <button onClick={() => setIsSettingsOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={20}/></button>
                </div>
                <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">โลโก้บริษัท</label>
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center border overflow-hidden">
                                {systemConfig.logoUrl ? <img src={systemConfig.logoUrl} className="w-full h-full object-contain"/> : <Box className="text-slate-300"/>}
                            </div>
                            <label className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors flex items-center gap-2">
                                <Upload size={16} className={isLogoUploading ? "animate-spin" : ""}/>
                                {isLogoUploading ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูป'}
                                <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={isLogoUploading}/>
                            </label>
                        </div>
                    </div>
                    <form onSubmit={handleSettingsSave} className="space-y-4 pt-4 border-t">
                        <div>
                            <h4 className="font-bold flex items-center gap-2 text-green-600 mb-3"><MessageSquare size={18}/> LINE Messaging API</h4>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Channel Access Token</label>
                            <input name="lineAccessToken" defaultValue={systemConfig.lineAccessToken || ''} className="w-full p-2 border rounded-lg text-sm font-mono bg-slate-50 mb-3" placeholder="Token..."/>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Target ID (สำหรับทดสอบ/Admin)</label>
                            <div className="flex gap-2">
                                <input name="lineTargetId" defaultValue={systemConfig.lineTargetId || ''} className="flex-1 p-2 border rounded-lg text-sm font-mono bg-slate-50" placeholder="ID..."/>
                                <button type="button" onClick={(e) => {
                                    const myProfile = dbUsers.find(u => u.id === loggedInUser.id);
                                    if(myProfile?.lineUserId) {
                                        const input = e.target.previousElementSibling;
                                        input.value = myProfile.lineUserId;
                                        showNotification('ดึง ID ของคุณเรียบร้อย');
                                    } else {
                                        showNotification('ไม่พบ LINE ID ในข้อมูลพนักงานของคุณ', 'warning');
                                    }
                                }} className="bg-blue-100 text-blue-700 px-3 py-1 rounded text-xs whitespace-nowrap hover:bg-blue-200">ดึงจากข้อมูลของฉัน</button>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">* ระบบจะส่งแจ้งเตือนไปยังพนักงานแต่ละสาขาโดยอัตโนมัติตามที่มีการตั้งค่าไว้</p>
                        </div>
                        <button type="submit" className="w-full bg-slate-800 text-white py-3 rounded-lg font-bold hover:bg-slate-900 shadow-lg">บันทึกการตั้งค่า</button>
                    </form>
                </div>
            </div>
        </div>
      );
  };

  const NavContent = () => {
    const MenuItem = ({ id, icon: Icon, label }) => (
      <button 
        onClick={() => { setActiveTab(id); if(window.innerWidth < 768) setIsMobileMenuOpen(false); }} 
        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm font-medium my-0.5 ${activeTab === id ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
      >
        <Icon size={18} />
        <span>{label}</span>
      </button>
    );

    const MenuGroup = ({ label, children, initOpen = false }) => {
      const [isOpen, setIsOpen] = useState(initOpen);
      return (
        <div className="mb-2">
           <button onClick={() => setIsOpen(!isOpen)} className="w-full flex items-center justify-between px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-wider hover:text-slate-300 transition-colors">
             <span>{label}</span>
             <ChevronRight size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}/>
           </button>
           <div className={`overflow-hidden transition-all duration-300 ${isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
             <div className="pl-2 pr-2"> 
               {children}
             </div>
           </div>
        </div>
      );
    };

    return (
      <>
        <div className="p-6 border-b border-slate-700 relative">
          <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                  {systemConfig.logoUrl ? <img src={systemConfig.logoUrl} className="w-full h-full object-contain"/> : <Box className="text-blue-600"/>}
              </div>
              <div>
                  <h1 className="text-sm font-bold text-slate-200 leading-tight">PBD STORE System</h1>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                        systemMode === 'pos' ? 'bg-green-500 text-white' : 
                        'bg-blue-500 text-white'
                  }`}>
                      {systemMode === 'pos' ? 'POS Mode' : 'Inventory'}
                  </span>
              </div>
          </div>
          <div className="flex items-center gap-2 mt-4 bg-slate-900 p-2 rounded-lg">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-xs font-bold text-white">{loggedInUser?.name?.[0] || 'U'}</div>
            <div className="overflow-hidden"><p className="text-sm font-medium truncate text-white">{loggedInUser?.name}</p><p className="text-xs text-slate-400 truncate">{loggedInUser?.branch}</p></div>
          </div>
        </div>

        <nav className="flex-1 py-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 px-3">
            
           {/* POS Navigation */}
           {systemMode === 'pos' && (
               <>
                   <MenuItem id="pos_terminal" icon={Monitor} label="หน้าขาย (Terminal)" />
                   <MenuItem id="pos_dashboard" icon={BarChart3} label="สรุปยอดขาย" />
               </>
           )}

           {/* Inventory Navigation (Accordion Style from your code) */}
           {systemMode === 'inventory' && (
               <>
                    {loggedInUser?.role !== 'requester' && (
                      <MenuGroup label="ภาพรวม (Overview)" initOpen={true}>
                        <MenuItem id="dashboard" icon={LayoutDashboard} label="ภาพรวม" />
                        <MenuItem id="summary_report" icon={Calculator} label="รายงานสรุป" />
                        <MenuItem id="branch_stock" icon={Store} label="คลังสินค้าสาขา" />
                      </MenuGroup>
                    )}
                    {loggedInUser?.role === 'requester' && (
                        <MenuGroup label="ภาพรวม (Overview)" initOpen={true}>
                            <MenuItem id="summary_report" icon={Calculator} label="รายงานสรุป" />
                            <MenuItem id="branch_stock" icon={Store} label="คลังสินค้าสาขา" />
                        </MenuGroup>
                    )}

                    {loggedInUser?.role === 'storekeeper' && (
                      <MenuGroup label="คลังสินค้าใหญ่ (HQ)">
                        <MenuItem id="inventory" icon={Archive} label="คลังสินค้า (Stock)" />
                        <MenuItem id="grouped_inventory" icon={Layers} label="สรุปสต็อกรวม (ตามชื่อ)" />
                        <MenuItem id="transfer_out" icon={Truck} label="โอนสินค้า (ไปสาขา)" />
                        <MenuItem id="transfer_in" icon={ClipboardCheck} label="รับสินค้า (Admin Override)" />
                        <MenuItem id="issue_return" icon={ArrowRightLeft} label="เบิก-จ่าย / รับคืน" />
                        <MenuItem id="inter_branch" icon={Shuffle} label="อนุมัติโอนระหว่างสาขา" />
                      </MenuGroup>
                    )}

                    {loggedInUser?.role === 'requester' && (
                      <MenuGroup label="เมนูสาขา" initOpen={true}>
                        <MenuItem id="transfer_in" icon={ClipboardCheck} label="รับสินค้าเข้า (จาก HQ)" />
                        <MenuItem id="inter_branch" icon={Shuffle} label="โอนสินค้าระหว่างสาขา" />
                        <MenuItem id="team_transfer" icon={MoveRight} label="โอนระหว่างทีม (ในสาขา)" />
                        <MenuItem id="new_request" icon={ScanBarcode} label="ขอเบิก/คืน (สแกน)" />
                        <MenuItem id="my_requests" icon={ClipboardList} label="รายการของฉัน" />
                      </MenuGroup>
                    )}

                    {loggedInUser?.role === 'approver' && (
                      <MenuGroup label="เมนูผู้อนุมัติ" initOpen={true}>
                        <MenuItem id="approvals" icon={CheckCircle} label="รายการรออนุมัติ" />
                        <MenuItem id="inter_branch" icon={Shuffle} label="โอนสินค้าระหว่างสาขา" />
                        <MenuItem id="team_transfer" icon={MoveRight} label="โอนระหว่างทีม (ในสาขา)" />
                        <MenuItem id="new_request" icon={ScanBarcode} label="ขอเบิก/คืน (สแกน)" />
                        <MenuItem id="my_requests" icon={ClipboardList} label="รายการของฉัน" />
                      </MenuGroup>
                    )}

                    <MenuGroup label="ระบบและรายงาน">
                        {(loggedInUser?.role === 'storekeeper' || loggedInUser?.role === 'approver') && <MenuItem id="transfer_report" icon={FileSpreadsheet} label="รายงานการโอน" />}
                        {loggedInUser?.role === 'storekeeper' && <MenuItem id="users" icon={Users} label="จัดการผู้ใช้งาน" />}
                        <MenuItem id="history" icon={FileText} label="ประวัติทั้งหมด" />
                        {loggedInUser?.role === 'storekeeper' && <MenuItem id="settings" icon={Settings} label="ตั้งค่าระบบ" />}
                    </MenuGroup>
               </>
           )}
        </nav>
        <div className="p-4 border-t border-slate-700 space-y-2">
             <button onClick={() => setSystemMode('landing')} className="w-full flex items-center justify-center gap-2 text-slate-300 hover:bg-slate-800 p-3 rounded-xl transition-colors font-medium text-sm"><ArrowRightLeft size={16} /> เปลี่ยนระบบ</button>
            <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 text-red-400 hover:bg-slate-800 p-3 rounded-xl transition-colors font-medium"><LogOut size={18} /> ออกจากระบบ</button>
        </div>
      </>
    );
  };

  const Sidebar = () => (<div className="w-64 bg-[#001E6E] text-white flex flex-col h-screen fixed left-0 top-0 shadow-xl z-20 hidden md:flex print:hidden"><NavContent /></div>);
  
  const LoginView = () => {
      const [pin, setPin] = useState('');
      const onPinSubmit = (e) => { e.preventDefault(); handleLogin(pin); };
      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-[#850000] p-4 relative animate-in fade-in">
          <button onClick={() => setSystemMode('landing')} className="absolute top-4 left-4 flex items-center gap-2 text-slate-500 hover:text-slate-800 bg-white px-4 py-2 rounded-lg shadow-sm"><ArrowRightLeft size={16}/> เปลี่ยนระบบ</button>
          <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md text-center">
            <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg text-white ${systemMode === 'pos' ? 'bg-green-500' : 'bg-blue-600'}`}>
                {systemMode === 'pos' ? <Store size={36} /> : <Archive size={36} />}
            </div>
            <h1 className="text-xl font-bold text-slate-800 mb-1">
                {systemMode === 'pos' ? 'เข้าสู่ระบบ POS' : 'เข้าสู่ระบบคลังสินค้า'}
            </h1>
            <p className="text-slate-500 mb-8 text-sm">กรุณาระบุรหัส PIN เพื่อยืนยันตัวตน</p>
            <form onSubmit={onPinSubmit} className="space-y-6">
              <input type="password" inputMode="numeric" maxLength="6" placeholder="PIN" className="w-full text-center text-3xl tracking-widest py-4 border-2 border-slate-200 rounded-xl focus:border-blue-500 focus:ring-0 outline-none transition-all" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus />
              <button type="submit" className={`w-full text-white text-lg font-bold py-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${systemMode === 'pos' ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}><LogIn size={24} /> เข้าสู่ระบบ</button>
            </form>
             {dbUsers.length === 0 && <div className="mt-6 p-4 bg-yellow-50 text-yellow-800 text-sm rounded-lg border border-yellow-200">ใช้รหัส <code>0000</code> ครั้งแรก</div>}
          </div>
        </div>
      );
  };

  // --- Main Render Logic ---
  if (systemMode === 'landing') return <LandingPageView />;
  if (!user) return <div className="flex h-screen items-center justify-center text-slate-500">Connecting...</div>;
  if (!loggedInUser) return <LoginView />;

  return (
    <div className="flex bg-slate-100 min-h-screen font-sans text-slate-800">
      <ToastContainer />
      <SettingsDialog />
      <ConfirmModal />
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="relative w-64 bg-slate-800 text-white flex flex-col h-full shadow-2xl animate-in slide-in-from-left">
            <button onClick={() => setIsMobileMenuOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white"><X size={24}/></button>
            <NavContent />
          </div>
        </div>
      )}
      <Sidebar />
      <div className="flex-1 md:ml-64 p-4 md:p-8 overflow-y-auto h-screen relative">
         <div className="md:hidden flex items-center justify-between mb-6 sticky top-0 bg-slate-100 z-10 py-2 border-b border-slate-200/50 backdrop-blur-sm">
             <div className="flex items-center gap-3">
                 <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 -ml-2 text-slate-700 hover:bg-slate-200 rounded-lg"><Menu size={24} /></button>
                 <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-white rounded flex items-center justify-center overflow-hidden border border-slate-200">{systemConfig.logoUrl ? <img src={systemConfig.logoUrl} className="w-full h-full object-contain"/> : <Box className="text-blue-600"/>}</div>
                    <h1 className="text-lg font-bold text-slate-800">PBD System</h1>
                 </div>
             </div>
             <div className="flex items-center gap-2">
                 {loggedInUser.role === 'storekeeper' && <button onClick={() => setIsSettingsOpen(true)} className="p-2 text-slate-500 rounded-full hover:bg-slate-200"><Settings size={20}/></button>}
                 <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-sm border-2 border-white">{loggedInUser?.name?.[0] || 'U'}</div>
             </div>
         </div>
         <div className="max-w-6xl mx-auto pb-20 md:pb-0">
             {activeTab === 'pos_terminal' && <POSView />}
             {activeTab === 'pos_dashboard' && <POSDashboard />}
             {activeTab === 'dashboard' && <><h2 className="text-2xl font-bold mb-6 text-slate-800">ภาพรวมระบบ</h2><DashboardView /></>}
             {activeTab === 'summary_report' && <SummaryReportView />}
             {activeTab === 'branch_stock' && <BranchStockView />}
             {activeTab === 'transfer_out' && <TransferOutView />}
             {activeTab === 'transfer_in' && <TransferReceiveView />}
             {activeTab === 'transfer_report' && <TransferReportView />}
             {activeTab === 'users' && <UserManagementView />}
             {activeTab === 'inventory' && <InventoryView />}
             {activeTab === 'grouped_inventory' && <GroupedInventoryReportView />} 
             {activeTab === 'new_request' && <NewRequestView />}
             {activeTab === 'team_transfer' && <TeamTransferView />}
             {activeTab === 'inter_branch' && <InterBranchView />} 
             {activeTab === 'my_requests' && <><h2 className="text-2xl font-bold mb-6">รายการของฉัน</h2><TransactionList /></>}
             {activeTab === 'approvals' && <><h2 className="text-2xl font-bold mb-6">รายการรออนุมัติ</h2><TransactionList filterStatus="PENDING" adminMode={true} /></>}
             {activeTab === 'issue_return' && <><h2 className="text-2xl font-bold mb-6">จัดการ เบิก-จ่าย / รับคืน</h2><TransactionList adminMode={true} /></>}
             {activeTab === 'history' && <><h2 className="text-2xl font-bold mb-6">ประวัติรายการทั้งหมด</h2><TransactionList adminMode={true} /></>}
         </div>
      </div>
    </div>
  );
}
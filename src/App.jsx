import React, { useState, useEffect } from 'react';
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set, push, remove } from 'firebase/database';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';

// --- MASUKKAN FIREBASE CONFIG LU DI SINI ---
const firebaseConfig = {
  apiKey: "AIzaSyDu9Lw3CJxGpWg7dRJWg1ZjnX_PP-AN0SA",
  authDomain: "woodball-kepri-d19f6.firebaseapp.com",
  databaseURL:
    "https://woodball-kepri-d19f6-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "woodball-kepri-d19f6",
  storageBucket: "woodball-kepri-d19f6.firebasestorage.app",
  messagingSenderId: "830816791775",
  appId: "1:830816791775:web:7d95f8e36520907a1f8d6a",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// DAFTAR AKUN (SUDAH BERSIH DARI TITIK)
const USERS = {
  "adminkepri": { pass: "kepri2026", role: "admin_provinsi", region: "Kepri" },
  "adminkarimun": { pass: "karimun123", role: "admin_kabupaten", region: "Kab Karimun" },
  "atletkarimun": { pass: "atlet123", role: "atlet", region: "Kab Karimun" },
  "adminbintan": { pass: "bintan123", role: "admin_kabupaten", region: "Kab Bintan" },
  "atletbintan": { pass: "atlet123", role: "atlet", region: "Kab Bintan" },
  "adminbatam": { pass: "batam123", role: "admin_kabupaten", region: "Kota Batam" },
  "atletbatam": { pass: "atlet123", role: "atlet", region: "Kota Batam" },
  "admintpi": { pass: "tpi123", role: "admin_kabupaten", region: "Kota Tanjungpinang" },
  "atlettpi": { pass: "atlet123", role: "atlet", region: "Kota Tanjungpinang" },
  "adminanambas": { pass: "anambas123", role: "admin_kabupaten", region: "Kab Anambas" },
  "atletanambas": { pass: "atlet123", role: "atlet", region: "Kab Anambas" },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [events, setEvents] = useState([]);
  const [regions, setRegions] = useState([]);
  const [activeEvent, setActiveEvent] = useState('');
  const [activeRegion, setActiveRegion] = useState('');
  const [mode, setMode] = useState('Stroke');
  const [players, setPlayers] = useState([]);

  const [formName, setFormName] = useState('');
  const [strokeScores, setStrokeScores] = useState(Array(12).fill(''));
  const [fairwayOpponent, setFairwayOpponent] = useState('');
  const [fairwayWin, setFairwayWin] = useState('');
  const [fairwayLoss, setFairwayLoss] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    const account = USERS[loginUsername.toLowerCase()];
    if (account && account.pass === loginPassword) {
      setUser(account);
      // Titik sudah dihapus disini
      setActiveRegion(account.role === 'admin_provinsi' ? 'Kab Karimun' : account.region);
    } else {
      alert("Username atau Password salah!");
    }
  };

  useEffect(() => {
    if (!user) return;
    onValue(ref(db, 'events'), (snapshot) => {
      const data = snapshot.val() || { "Porprov 2026 Kepri": true };
      const eventList = Object.keys(data);
      setEvents(eventList);
      if (!activeEvent) setActiveEvent(eventList[0]);
    });
    onValue(ref(db, 'regions'), (snapshot) => {
      // Titik sudah dihapus disini
      const data = snapshot.val() || {
        "Kab Karimun": true, "Kab Bintan": true, "Kota Batam": true, "Kota Tanjungpinang": true, "Kab Anambas": true
      };
      setRegions(Object.keys(data));
    });
  }, [user]);

  useEffect(() => {
    if (!activeEvent || !activeRegion) return;
    const path = `data/${activeEvent}/${activeRegion}/${mode}`;
    onValue(ref(db, path), (snapshot) => {
      const data = snapshot.val();
      setPlayers(data ? Object.keys(data).map(key => ({ id: key, ...data[key] })) : []);
    });
  }, [activeEvent, activeRegion, mode]);

  const handleAddEvent = () => {
    const newEvent = prompt("Nama Event Baru:");
    // Hapus titik jika admin masukin nama event pake titik
    if (newEvent) set(ref(db, `events/${newEvent.replace(/\./g, '')}`), true);
  };

  const handleAddRegion = () => {
    const newRegion = prompt("Nama Kabupaten/Kota Baru (TIDAK BOLEH PAKAI TITIK):");
    if (newRegion) set(ref(db, `regions/${newRegion.replace(/\./g, '')}`), true);
  };

  const handleSubmitData = (e) => {
    e.preventDefault();
    if (!formName) return alert("Nama wajib diisi!");
    const newRef = push(ref(db, `data/${activeEvent}/${activeRegion}/${mode}`));
    if (mode === 'Stroke') {
      const total = strokeScores.reduce((a, b) => a + (parseInt(b) || 0), 0);
      set(newRef, { nama: formName.toUpperCase(), scores: strokeScores.map(s => parseInt(s)||0), total });
      setStrokeScores(Array(12).fill(''));
    } else {
      set(newRef, { nama: formName.toUpperCase(), lawan: fairwayOpponent.toUpperCase(), menang: parseInt(fairwayWin)||0, kalah: parseInt(fairwayLoss)||0 });
      setFairwayOpponent(''); setFairwayWin(''); setFairwayLoss('');
    }
    setFormName('');
  };

  const handleDelete = (id) => {
    if (window.confirm("Hapus data ini?")) remove(ref(db, `data/${activeEvent}/${activeRegion}/${mode}/${id}`));
  };

  const handleExport = (type) => {
    const fileName = `Data_${mode}_${activeRegion}_${activeEvent}`;
    let dataToExport = mode === 'Stroke' 
      ? players.map((p, i) => ({ No: i + 1, Nama: p.nama, Total: p.total, Gate: p.scores.join('-') }))
      : players.map((p, i) => ({ No: i + 1, Nama: p.nama, Lawan: p.lawan, Menang: p.menang, Kalah: p.kalah }));

    if (type === 'excel') {
      const ws = XLSX.utils.json_to_sheet(dataToExport);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
      XLSX.writeFile(wb, `${fileName}.xlsx`);
    } else {
      const doc = new jsPDF();
      doc.text(`Laporan ${mode}`, 14, 15);
      doc.autoTable({ head: [Object.keys(dataToExport[0] || {})], body: dataToExport.map(Object.values), startY: 20 });
      doc.save(`${fileName}.pdf`);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <form onSubmit={handleLogin} className="p-8 border-2 border-black w-96">
          <h2 className="text-2xl font-bold mb-8 text-center tracking-widest">LOGIN</h2>
          <input className="w-full mb-4 p-3 border border-black focus:outline-none" type="text" placeholder="Username" value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} required />
          <input className="w-full mb-8 p-3 border border-black focus:outline-none" type="password" placeholder="Password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required />
          <button className="w-full bg-black text-white p-4 font-bold tracking-widest hover:bg-gray-800">MASUK</button>
        </form>
      </div>
    );
  }

  const canEdit = user.role === 'admin_provinsi' || user.role === 'admin_kabupaten';

  return (
    <div className="min-h-screen bg-white text-black p-8 font-sans">
      <div className="max-w-6xl mx-auto flex justify-between items-center border-b-2 border-black pb-4 mb-8">
        <h1 className="text-3xl font-black tracking-tighter">
          WOODBALL <span className="font-light text-gray-400">DATA</span>
        </h1>
        <div className="flex items-center gap-4">
          <span className="text-sm font-bold border px-3 py-1">{user.region.toUpperCase()}</span>
          <button onClick={() => setUser(null)} className="px-4 py-2 bg-black text-white text-sm font-bold hover:bg-gray-800">KELUAR</button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="flex flex-col gap-6">
          <div>
            <h3 className="font-bold text-xs uppercase tracking-widest mb-2">Event</h3>
            <select className="w-full p-3 border border-black text-sm font-bold" value={activeEvent} onChange={(e) => setActiveEvent(e.target.value)}>
              {events.map(ev => <option key={ev} value={ev}>{ev}</option>)}
            </select>
            {user.role === 'admin_provinsi' && <button onClick={handleAddEvent} className="mt-2 w-full text-xs py-2 border border-black font-bold hover:bg-gray-100">+ EVENT</button>}
          </div>

          <div>
            <h3 className="font-bold text-xs uppercase tracking-widest mb-2">Wilayah</h3>
            <select className="w-full p-3 border border-black text-sm font-bold" value={activeRegion} onChange={(e) => setActiveRegion(e.target.value)} disabled={user.role !== 'admin_provinsi'}>
              {user.role === 'admin_provinsi' ? regions.map(rg => <option key={rg} value={rg}>{rg}</option>) : <option value={user.region}>{user.region}</option>}
            </select>
            {user.role === 'admin_provinsi' && <button onClick={handleAddRegion} className="mt-2 w-full text-xs py-2 border border-black font-bold hover:bg-gray-100">+ WILAYAH</button>}
          </div>

          <div>
            <h3 className="font-bold text-xs uppercase tracking-widest mb-2">Mode</h3>
            <div className="flex flex-col gap-2">
              <button onClick={() => setMode('Stroke')} className={`py-3 font-bold border-2 ${mode === 'Stroke' ? 'bg-black text-white border-black' : 'border-gray-200'}`}>STROKE</button>
              <button onClick={() => setMode('Fairway')} className={`py-3 font-bold border-2 ${mode === 'Fairway' ? 'bg-black text-white border-black' : 'border-gray-200'}`}>FAIRWAY</button>
            </div>
          </div>
        </div>

        <div className="col-span-3 flex flex-col gap-8">
          {canEdit && (
            <div className="border border-black p-6">
              <h2 className="font-black text-xl mb-6 uppercase">INPUT {mode}</h2>
              <form onSubmit={handleSubmitData}>
                <input type="text" className="w-full mb-4 p-3 border border-black focus:outline-none" placeholder="NAMA ATLET" value={formName} onChange={(e) => setFormName(e.target.value)} />
                {mode === 'Stroke' ? (
                  <div className="grid grid-cols-6 gap-2 mb-6">
                    {strokeScores.map((s, i) => <input key={i} type="number" className="p-3 border border-gray-300 text-center font-bold focus:outline-none" placeholder={`G${i+1}`} value={s} onChange={(e) => { const newS = [...strokeScores]; newS[i] = e.target.value; setStrokeScores(newS); }} />)}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <input type="text" className="p-3 border border-black focus:outline-none" placeholder="LAWAN TANDING" value={fairwayOpponent} onChange={(e) => setFairwayOpponent(e.target.value)} />
                    <input type="number" className="p-3 border border-black focus:outline-none" placeholder="MENANG" value={fairwayWin} onChange={(e) => setFairwayWin(e.target.value)} />
                    <input type="number" className="p-3 border border-black focus:outline-none" placeholder="KALAH" value={fairwayLoss} onChange={(e) => setFairwayLoss(e.target.value)} />
                  </div>
                )}
                <button className="px-8 py-3 bg-black text-white font-bold tracking-widest hover:bg-gray-800">SIMPAN</button>
              </form>
            </div>
          )}

          <div>
            <div className="flex justify-between items-end mb-4">
              <h2 className="font-black text-xl uppercase">DATA {mode}</h2>
              <div className="flex gap-2">
                <button onClick={() => handleExport('pdf')} className="px-4 py-2 border border-black text-xs font-bold hover:bg-gray-100">UNDUH PDF</button>
                <button onClick={() => handleExport('excel')} className="px-4 py-2 border border-black text-xs font-bold hover:bg-gray-100">UNDUH EXCEL</button>
              </div>
            </div>
            <table className="w-full text-left border-collapse border border-black">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest">Nama</th>
                  {mode === 'Stroke' ? <><th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest">Gate Detail</th><th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest">Total</th></> : <><th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest">Lawan</th><th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest">W - L</th></>}
                  {canEdit && <th className="p-4 border-b border-black font-bold text-xs uppercase tracking-widest text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {players.map(p => (
                  <tr key={p.id} className="border-b border-gray-200">
                    <td className="p-4 font-bold">{p.nama}</td>
                    {mode === 'Stroke' ? <><td className="p-4 text-sm tracking-widest">{p.scores.join(' - ')}</td><td className="p-4 font-black text-lg">{p.total}</td></> : <><td className="p-4 font-semibold">{p.lawan}</td><td className="p-4 font-bold"><span className="text-black">{p.menang}</span> - <span className="text-gray-400">{p.kalah}</span></td></>}
                    {canEdit && <td className="p-4 text-center"><button onClick={() => handleDelete(p.id)} className="text-black font-bold hover:text-red-500">X</button></td>}
                  </tr>
                ))}
                {players.length === 0 && <tr><td colSpan="4" className="p-8 text-center text-gray-400 font-bold tracking-widest">KOSONG</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
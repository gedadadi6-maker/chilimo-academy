import React, { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, Plus, CheckCircle2, Package, Truck, Receipt } from 'lucide-react';
import { Language, SchoolStoreItem, SchoolStoreOrder, UserAccount } from '../types';
import {
  getStoredStoreItems,
  getStoredStoreOrders,
  getStoredUsers,
  addStoreCatalogItem,
  placeStoreOrder,
  advanceStoreOrderStatus,
} from '../data/mockData';

interface SchoolStorePanelProps {
  currentLang: Language;
  viewerRole: 'student' | 'parent' | 'admin';
  actorId: string;
  actorName: string;
  defaultStudentId?: string;
  defaultStudentName?: string;
  defaultGradeLevel?: string;
  onNotify: (msg: string) => void;
}

export const SchoolStorePanel: React.FC<SchoolStorePanelProps> = ({
  currentLang,
  viewerRole,
  actorId,
  actorName,
  defaultStudentId,
  defaultStudentName,
  defaultGradeLevel,
  onNotify,
}) => {
  const [items, setItems] = useState<SchoolStoreItem[]>(getStoredStoreItems);
  const [orders, setOrders] = useState<SchoolStoreOrder[]>(getStoredStoreOrders);
  const [students, setStudents] = useState<UserAccount[]>(() =>
    getStoredUsers().filter((u) => u.role === 'student')
  );
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | SchoolStoreItem['category']>('ALL');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | SchoolStoreOrder['status']>('ALL');

  // Ordering modal/drawer state
  const [selectedItem, setSelectedItem] = useState<SchoolStoreItem | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<'Telebirr' | 'CBE' | 'Cash'>('Telebirr');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [targetStudentId, setTargetStudentId] = useState<string>(defaultStudentId || '151');

  // Admin add item state
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newSku, setNewSku] = useState('');
  const [newNameOm, setNewNameOm] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newCategory, setNewCategory] = useState<SchoolStoreItem['category']>('Uniform');
  const [newPrice, setNewPrice] = useState('950');
  const [newStock, setNewStock] = useState('25');
  const [newSizes, setNewSizes] = useState('Small, Medium, Large');

  const pick = (om: string, en: string, am: string) =>
    currentLang === 'om' ? om : currentLang === 'am' ? am : en;

  useEffect(() => {
    const sync = () => {
      setItems(getStoredStoreItems());
      setOrders(getStoredStoreOrders());
      setStudents(getStoredUsers().filter((u) => u.role === 'student'));
    };
    window.addEventListener('chilimo:data-updated', sync);
    return () => window.removeEventListener('chilimo:data-updated', sync);
  }, []);

  const filteredItems = useMemo(
    () => (categoryFilter === 'ALL' ? items : items.filter((i) => i.category === categoryFilter)),
    [items, categoryFilter]
  );

  const visibleOrders = useMemo(() => {
    let base = orders;
    if (viewerRole !== 'admin') {
      base = base.filter(
        (o) =>
          o.buyerId === actorId ||
          (defaultStudentId ? o.studentId === defaultStudentId : false) ||
          o.studentId === actorId
      );
    }
    if (orderStatusFilter !== 'ALL') {
      base = base.filter((o) => o.status === orderStatusFilter);
    }
    return base;
  }, [orders, viewerRole, actorId, defaultStudentId, orderStatusFilter]);

  const stats = useMemo(() => {
    const totalStock = items.reduce((sum, i) => sum + i.stockCount, 0);
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + o.totalEtb, 0);
    return {
      skuCount: items.length,
      totalStock,
      pendingCount,
      deliveredRevenue,
    };
  }, [items, orders]);

  const openOrderBox = (item: SchoolStoreItem) => {
    setSelectedItem(item);
    setSelectedVariant(item.sizesAvailable[0] || 'Standard');
    setQuantity(1);
    setPaymentRef('');
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const chosenStudent = students.find((s) => s.id === targetStudentId);
    const stuId = chosenStudent?.id || defaultStudentId || actorId;
    const stuName = chosenStudent?.name || defaultStudentName || actorName;
    const stuGrade = chosenStudent?.departmentOrGrade || defaultGradeLevel || 'Grade 7';

    const created = placeStoreOrder({
      buyerId: actorId,
      buyerName: actorName,
      studentId: stuId,
      studentName: stuName,
      gradeLevel: stuGrade,
      itemId: selectedItem.id,
      sizeOrVariant: selectedVariant || selectedItem.sizesAvailable[0] || 'Standard',
      quantity,
      paymentMethod,
      paymentRef,
    });
    if (created) {
      setItems(getStoredStoreItems());
      setOrders(getStoredStoreOrders());
      setSelectedItem(null);
      onNotify(
        pick(
          `Ajajni ${created.id} (${created.itemName}) milkaa'inaan ergameera.`,
          `Store order ${created.id} placed for ${created.studentName}.`,
          `ትዕዛዝ ${created.id} በተሳካ ሁኔታ ተልኳል።`
        )
      );
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newNameEn.trim()) return;
    const created = addStoreCatalogItem({
      sku: newSku.trim().toUpperCase(),
      nameOm: newNameOm.trim() || newNameEn.trim(),
      nameEn: newNameEn.trim(),
      category: newCategory,
      priceEtb: Math.max(50, Number(newPrice) || 500),
      stockCount: Math.max(0, Number(newStock) || 10),
      sizesAvailable: newSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setItems(getStoredStoreItems());
    setShowAddForm(false);
    setNewSku('');
    setNewNameOm('');
    setNewNameEn('');
    onNotify(
      pick(
        `Meeshaan dukaanii haaraan (${created.sku}) dabalameera.`,
        `Catalog item ${created.nameEn} added.`,
        `አዲስ የሱቅ ዕቃ (${created.sku}) ታክሏል።`
      )
    );
  };

  const handleAdvanceStatus = (orderId: string, nextStatus: 'ready_for_pickup' | 'delivered') => {
    const updated = advanceStoreOrderStatus(orderId, nextStatus, actorName);
    if (updated) {
      setItems(getStoredStoreItems());
      setOrders(getStoredStoreOrders());
      onNotify(
        nextStatus === 'delivered'
          ? pick(
              `Ajajni ${orderId} kennamee galii (${updated.totalEtb.toLocaleString()} ETB) kuusaa herregaatti galeera.`,
              `Order ${orderId} delivered & ${updated.totalEtb.toLocaleString()} ETB synced to Finance Ledger.`,
              `ትዕዛዝ ${orderId} ተሰጥቶ ${updated.totalEtb.toLocaleString()} ብር ወደ ፋይናንስ ገቢ ተመዝግቧል።`
            )
          : pick(
              `Ajajni ${orderId} fudhannaaf qophaa'eera; maatiif beeksisni ergameera.`,
              `Order ${orderId} marked ready for pickup and parent notified.`,
              `ትዕዛዝ ${orderId} ለመውሰድ ዝግጁ ሆኗል።`
            )
      );
    }
  };

  const statusLabel = (status: SchoolStoreOrder['status']) => {
    if (status === 'pending') return pick('Eegaa Jira', 'Pending', 'በመጠባበቅ ላይ');
    if (status === 'ready_for_pickup') return pick("Fudhannaaf Qophaa'e", 'Ready for Pickup', 'ለመውሰድ ዝግጁ');
    return pick('Kennameera (Verified)', 'Delivered & Paid', 'ተሰጥቷል');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0f1e36] text-amber-400 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0f1e36]">
              {pick(
                'Dukana Yuunifoormii, Kitaabotaa & Meeshaalee Barnootaa',
                'School Uniform, Bookstore & Supply Store',
                'የትምህርት ቤት ዩኒፎርም፣ መጽሐፍት እና ቁሳቁስ ሱቅ'
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {pick(
                'Yuunifoormii, kitaabaafi dabtara ajajadhu; mirkaneessi kaffaltii kallattiin gara kuusaa herregaa seena.',
                'Order official uniforms, textbooks & branded kits. Completed deliveries auto-sync stock and Finance income.',
                'ዩኒፎርም፣ መጽሐፍት እና ደብተር ይዘዙ፤ የተጠናቀቁ ትዕዛዞች ክምችትንና የፋይናንስ መዝገብን በራስ-ሰር ያዘምናሉ።'
              )}
            </p>
          </div>
        </div>
        {viewerRole === 'admin' && (
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2.5 bg-[#0f1e36] hover:bg-[#1a3156] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>{pick('Meeshaa Haaraa Dabali', 'Add Catalog Item', 'አዲስ ዕቃ ጨምር')}</span>
          </button>
        )}
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {pick('Gosa Meeshaalee', 'Catalog SKUs', 'የዕቃ ዓይነቶች')}
          </div>
          <div className="text-2xl font-bold text-[#0f1e36] font-mono tabular-nums mt-1">
            {stats.skuCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {pick('Baay’ina Kuusaa', 'Units in Stock', 'በክምችት ያለ ብዛት')}
          </div>
          <div className="text-2xl font-bold text-[#0f1e36] font-mono tabular-nums mt-1">
            {stats.totalStock}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {pick('Ajaja Eegaa Jiru', 'Pending Orders', 'በመጠባበቅ ላይ ያሉ')}
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
            {stats.pendingCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {pick('Galii Dukaanii (ETB)', 'Delivered Sales', 'የተረከበ ሽያጭ (ETB)')}
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {stats.deliveredRevenue.toLocaleString()} <span className="text-xs font-sans">ETB</span>
          </div>
        </div>
      </div>

      {/* Admin Add Item Drawer */}
      {viewerRole === 'admin' && showAddForm && (
        <form onSubmit={handleAddItem} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h4 className="font-bold text-sm text-[#0f1e36]">
            {pick('Meeshaa Kuusaa Haaraa Galmeessi', 'Register New Store Item', 'አዲስ የሱቅ ዕቃ መዝግብ')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
              placeholder="SKU (e.g. CHA-TIE-05)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              value={newNameOm}
              onChange={(e) => setNewNameOm(e.target.value)}
              placeholder="Maqaa Afaan Oromoo"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              required
              value={newNameEn}
              onChange={(e) => setNewNameEn(e.target.value)}
              placeholder="Item Name (English)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as SchoolStoreItem['category'])}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="Uniform">Uniform</option>
              <option value="Bookstore">Bookstore</option>
              <option value="Stationery">Stationery</option>
              <option value="Sports">Sports</option>
            </select>
            <input
              type="number"
              required
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Price ETB"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
            <input
              type="number"
              required
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              placeholder="Stock count"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <input
              type="text"
              value={newSizes}
              onChange={(e) => setNewSizes(e.target.value)}
              placeholder="Sizes/Variants comma-separated (Small, Medium, Large)"
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                {pick('Dhiisi', 'Cancel', 'ሰርዝ')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0f1e36] text-white text-xs font-bold cursor-pointer"
              >
                {pick('Olkaa’i', 'Save Item', 'አስቀምጥ')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'Uniform', 'Bookstore', 'Stationery', 'Sports'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border transition ${
              categoryFilter === cat
                ? 'bg-[#0f1e36] text-white border-[#0f1e36]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat === 'ALL' ? pick('Hunda', 'All Categories', 'ሁሉም') : cat}
          </button>
        ))}
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-slate-400">
                  {item.sku} • {item.category}
                </div>
                <h4 className="font-bold text-base text-[#0f1e36] mt-0.5">
                  {currentLang === 'om' ? item.nameOm : item.nameEn}
                </h4>
                <div className="text-xs text-slate-500 mt-1">
                  {pick('Safartuu / Gosa:', 'Sizes/Sets:', 'መጠኖች:')}{' '}
                  <span className="text-slate-700 font-medium">{item.sizesAvailable.join(', ')}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-bold text-[#0f1e36] font-mono tabular-nums">
                  {item.priceEtb.toLocaleString()} ETB
                </div>
                <div
                  className={`text-[11px] font-semibold mt-0.5 font-mono tabular-nums ${
                    item.stockCount > 10
                      ? 'text-emerald-700'
                      : item.stockCount > 0
                      ? 'text-amber-700'
                      : 'text-rose-700'
                  }`}
                >
                  {item.stockCount} {pick('kuusaa keessa', 'in stock', 'በመጋዘን')}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-slate-400" />
                {pick('Waajjira kuusaa keessaa kennama', 'Pickup at Bursar Desk', 'ከትምህርት ቤቱ ሱቅ ይወሰዳል')}
              </span>
              <button
                onClick={() => openOrderBox(item)}
                disabled={item.stockCount <= 0}
                className="px-4 py-2 bg-[#0f1e36] hover:bg-[#1a3156] disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {pick('Ajajadhu', 'Order Item', 'ይዘዙ')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Inline Order Confirmation Card */}
      {selectedItem && (
        <form
          onSubmit={handlePlaceOrder}
          className="bg-slate-50 rounded-2xl border border-slate-300 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-[#0f1e36]">
              {pick('Ajaja Mirkaneessi:', 'Place Order:', 'ትዕዛዝ ያረጋግጡ:')}{' '}
              {currentLang === 'om' ? selectedItem.nameOm : selectedItem.nameEn}
            </h4>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {pick('Cufi', 'Close', 'ዝጋ')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {viewerRole === 'admin' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {pick('Barataa', 'Student', 'ተማሪ')}
                </label>
                <select
                  value={targetStudentId}
                  onChange={(e) => setTargetStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.departmentOrGrade})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Safartuu / Gosa', 'Size / Set', 'መጠን / ዓይነት')}
              </label>
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {selectedItem.sizesAvailable.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Baay’ina', 'Quantity', 'ብዛት')}
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, selectedItem.stockCount)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Karaa Kaffaltii', 'Payment Method', 'የክፍያ ዘዴ')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'Telebirr' | 'CBE' | 'Cash')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="Telebirr">Telebirr</option>
                <option value="CBE">CBE Mobile</option>
                <option value="Cash">Cash at Bursar</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {pick('Lakkoofsa Nagahee (Dirqama miti)', 'Payment Ref (Optional)', 'የደረሰኝ ቁጥር')}
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="e.g. TLB-8812"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-mono"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="text-sm font-bold text-[#0f1e36] font-mono tabular-nums">
              {pick('Waliigala:', 'Total:', 'ጠቅላላ:')}{' '}
              {(selectedItem.priceEtb * quantity).toLocaleString()} ETB
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#0f1e36] rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {pick('Ajaja Ergi', 'Confirm Order', 'ትዕዛዝ አረጋግጥ')}
            </button>
          </div>
        </form>
      )}

      {/* Orders Tracking Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0f1e36]" />
            <h4 className="font-bold text-sm text-[#0f1e36]">
              {pick('Hordoffii Ajaja Dukaanii', 'Store Order Fulfillment Tracker', 'የሱቅ ትዕዛዞች ክትትል')}
            </h4>
          </div>
          <select
            value={orderStatusFilter}
            onChange={(e) => setOrderStatusFilter(e.target.value as 'ALL' | SchoolStoreOrder['status'])}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
          >
            <option value="ALL">{pick('Haala Hunda', 'All Statuses', 'ሁሉም ሁኔታዎች')}</option>
            <option value="pending">{pick('Eegaa Jira', 'Pending', 'በመጠባበቅ ላይ')}</option>
            <option value="ready_for_pickup">{pick("Qophaa'e", 'Ready for Pickup', 'ለመውሰድ ዝግጁ')}</option>
            <option value="delivered">{pick('Kennameera', 'Delivered', 'ተሰጥቷል')}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">ID / Date</th>
                <th className="py-3 px-4">{pick('Barataa', 'Student', 'ተማሪ')}</th>
                <th className="py-3 px-4">{pick('Meeshaa', 'Item', 'ዕቃ')}</th>
                <th className="py-3 px-4">{pick('Kaffaltii', 'Amount', 'ክፍያ')}</th>
                <th className="py-3 px-4">{pick('Haala', 'Status', 'ሁኔታ')}</th>
                {viewerRole === 'admin' && <th className="py-3 px-4 text-right">{pick('Tarkaanfii', 'Actions', 'እርምጃ')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={viewerRole === 'admin' ? 6 : 5} className="py-8 text-center text-slate-400">
                    {pick('Ajajni dukaanii homtuu hin argamne.', 'No store orders found.', 'ምንም የሱቅ ትዕዛዝ አልተገኘም።')}
                  </td>
                </tr>
              ) : (
                visibleOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono">
                      <div className="font-bold text-[#0f1e36]">{ord.id}</div>
                      <div className="text-[11px] text-slate-400">{ord.orderedAt}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{ord.studentName}</div>
                      <div className="text-[11px] text-slate-500">{ord.gradeLevel}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{ord.itemName}</div>
                      <div className="text-[11px] text-slate-500">
                        {ord.sizeOrVariant} × {ord.quantity}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-bold text-[#0f1e36]">{ord.totalEtb.toLocaleString()} ETB</div>
                      <div className="text-[11px] text-slate-500">
                        {ord.paymentMethod} {ord.paymentRef ? `(${ord.paymentRef})` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          ord.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : ord.status === 'ready_for_pickup'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {statusLabel(ord.status)}
                      </span>
                    </td>
                    {viewerRole === 'admin' && (
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {ord.status === 'pending' && (
                          <button
                            onClick={() => handleAdvanceStatus(ord.id, 'ready_for_pickup')}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Truck className="w-3 h-3" />
                            <span>{pick("Qophaa'e", 'Mark Ready', 'ዝግጁ አድርግ')}</span>
                          </button>
                        )}
                        {ord.status !== 'delivered' && (
                          <button
                            onClick={() => handleAdvanceStatus(ord.id, 'delivered')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{pick('Kenni & Ledger', 'Deliver & Sync', 'አስረክብ')}</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Upload, Save, X, Info, Banknote, Package, Tag, Barcode, Layers, Image as ImageIcon, Plus } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import clsx from 'clsx';
import { API } from '../services/appService';
import config from '../helper/config';
import { useAuth } from '../context/AuthContext';
import { showToast } from '../utils/notifications';




import CategoryModal from '../components/inventory/CategoryModal';

export default function AddProductPage({ onBack }) {
    const { user } = useAuth();
    const { categories, measurements ,addProduct} = useProducts();

    const fileInputRef = useRef(null);
    const barcodeInputRef = useRef(null);

    const [loading, setLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [suppliersLoading, setSuppliersLoading] = useState(false);
    const [supplierLoadError, setSupplierLoadError] = useState('');
    const [formData, setFormData] = useState({
        name: '',
        sinhala_name: '',
        description: '',
        measurement: '',
        price: '',
        cost: '',
        discount: '',
        barcode: '',
        stock: '',
        lowStockThreshold: '',
        supplier_id: '',
        received_date: '',
        category: '',
        status: 'active',
        image_code: '',
        image: '',
        taxRate: '',
        tags: ''
    });

    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const candidateId = user?.candidate_id || user?.id;

    useEffect(() => {
        let isActive = true;

        const loadSuppliers = async () => {
            if (!candidateId) return;
            setSuppliersLoading(true);
            setSupplierLoadError('');

            try {
                const response = await API.getSuppliers(candidateId);
                if (!response?.success) {
                    throw new Error(response?.message || 'Unable to load suppliers.');
                }

                if (isActive) {
                    setSuppliers((response.data || []).map((supplier) => ({
                        supplier_id: supplier.suplier_id || supplier.supplier_id || supplier.id,
                        name: supplier.company_name || supplier.name || 'Unnamed supplier',
                    })));
                }
            } catch (error) {
                console.error('Failed to load suppliers for product setup:', error);
                if (isActive) {
                    setSupplierLoadError('Suppliers could not be loaded. You can add this later.');
                }
            } finally {
                if (isActive) setSuppliersLoading(false);
            }
        };

        loadSuppliers();
        return () => {
            isActive = false;
        };
    }, [candidateId]);

    // Derived values
    const netPrice = parseFloat(formData.price || 0) - parseFloat(formData.discount || 0);
    const profit = (netPrice - parseFloat(formData.cost || 0)).toFixed(2);
    const margin = netPrice > 0 ? ((profit / netPrice) * 100).toFixed(1) : 0;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
        try {
            if (!formData.category) {
                showToast('error', 'Please select a category.');
                return;
            }

            setLoading(true);

            const payload = {
                candidate_id: candidateId,
                category_id: parseInt(formData.category),
                item_name: formData.name,
                sinhala_name: formData.sinhala_name,
                measurement_id: formData.measurement ? Number(formData.measurement) : undefined,
                bar_code: formData.barcode,
                sale_price: Number(formData.price),
                stoke_price: Number(formData.cost),
                current_quantity: Number(formData.stock || 0),
                low_stock_alert: Number(formData.lowStockThreshold),
                ...(formData.supplier_id ? { suplier_id: Number(formData.supplier_id) } : {}),
                ...(formData.received_date ? { stoke_ubdate_date: formData.received_date } : {}),
                // stoke_quantity: Number(formData.stock),
                // current_quantity: Number(formData.stock),
                discount: Number(formData.discount),
                image_code: formData.image_code,
                status_id: formData.status === "active" ? 1 : 2
            };
            await addProduct(payload);
            onBack();

        } catch (error) {
            console.error("Save failed:", error);
            showToast('error', error.message || 'Failed to save product.');
        } finally {
            setLoading(false);
        }
    };

    const handleClick = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const formData = new FormData();
            formData.append('image', file); // key MUST be "image"

            const res = await API.uploadItemImage(formData);
            
            const imageCode = res?.data?.image_code || res; // Handle both full response and direct code
            setFormData(prev => ({ ...prev, image_code: imageCode, image: `${config.pos_api_url}/static/images/products/${imageCode}` }));

        } catch (err) {
            console.error("Image upload failed:", err);
            showToast('error', 'Image upload failed.');
        }
    };

    return (
        <div className="max-w-[1200px] mx-auto pb-20 animate-in fade-in zoom-in-95 duration-300">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
                    >
                        <ArrowLeft className="w-6 h-6" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Add New Product</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Create a new item in your inventory</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={onBack}
                        className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="px-6 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-bold shadow-lg shadow-primary-500/20 active:scale-95 transition-all flex items-center gap-2"
                    >
                        {loading ? 'Saving...' : <><Save className="w-4 h-4" /> Save Product</>}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left Column - Main Info */}
                <div className="lg:col-span-2 space-y-6">
                    {/* General Information */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                            <Info className="w-5 h-5 text-primary-500" /> General Information
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Product Name (English)</label>
                                <input
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="e.g. Premium Leather Jacket"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">භාණ්ඩයේ නම (සිංහල)</label>
                                <input
                                    name="sinhala_name"
                                    value={formData.sinhala_name}
                                    onChange={handleChange}
                                    placeholder="උදා: පොල් තෙල්"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white font-sinhala"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows={4}
                                    placeholder="Enter detailed product description..."
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white resize-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Unit of Measurement</label>
                                <select
                                    name="measurement"
                                    value={formData.measurement}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                >
                                    <option value="">Select Measurement</option>
                                    {Object.entries(measurements).map(([id, label]) => (
                                        <option key={id} value={id}>{label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Pricing */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                            <Banknote className="w-5 h-5 text-green-500" /> Pricing & Costs
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Selling Price (RS)</label>
                                <input
                                    type="number"
                                    name="price"
                                    value={formData.price}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cost Price (RS, Optional)</label>
                                <input
                                    type="number"
                                    name="cost"
                                    value={formData.cost}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Discount (RS)</label>
                                <input
                                    type="number"
                                    name="discount"
                                    value={formData.discount}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                        </div>

                        {(formData.price || formData.cost) && (
                            <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400">Profit per item:</span>
                                    <span className={clsx("ml-2 font-bold", profit >= 0 ? "text-green-600" : "text-red-500")}>RS {profit}</span>
                                </div>
                                <div>
                                    <span className="text-slate-500 dark:text-slate-400">Margin:</span>
                                    <span className={clsx("ml-2 font-bold", margin >= 0 ? "text-green-600" : "text-red-500")}>{margin}%</span>
                                </div>
                            </div>
                        )}

                        {/* <div className="mt-4">
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tax Rate (%)</label>
                            <input
                                type="number"
                                name="taxRate"
                                value={formData.taxRate}
                                onChange={handleChange}
                                placeholder="0"
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                            />
                        </div> */}
                    </div>

                    {/* Inventory */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                            <Package className="w-5 h-5 text-purple-500" /> Inventory Configuration
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="md:col-span-2">
                                <label htmlFor="product-barcode" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Barcode</label>
                                <div className="flex gap-2">
                                    <div className="relative min-w-0 flex-1">
                                        <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input
                                            id="product-barcode"
                                            ref={barcodeInputRef}
                                            type="text"
                                            name="barcode"
                                            value={formData.barcode}
                                            onChange={handleChange}
                                            placeholder="Scan barcode or enter it manually"
                                            autoComplete="off"
                                            autoCapitalize="off"
                                            spellCheck={false}
                                            className="w-full min-w-0 pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => barcodeInputRef.current?.focus()}
                                        className="px-4 py-2.5 text-primary-700 bg-primary-50 hover:bg-primary-100 dark:bg-primary-900/20 dark:text-primary-300 dark:hover:bg-primary-900/40 rounded-xl text-sm font-semibold whitespace-nowrap"
                                    >
                                        Focus barcode
                                    </button>
                                </div>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Focus this field, then scan with a USB or Bluetooth barcode scanner.</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Initial Stock Quantity (Optional)</label>
                                <input
                                    type="number"
                                    name="stock"
                                    value={formData.stock}
                                    onChange={handleChange}
                                    min="0"
                                    step="0.01"
                                    placeholder="0"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Low Stock Alert</label>
                                <input
                                    type="number"
                                    name="lowStockThreshold"
                                    value={formData.lowStockThreshold}
                                    onChange={handleChange}
                                    placeholder="5"
                                    onWheel={(event) => event.currentTarget.blur()}
                                    className="no-number-spinner w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                            <div>
                                <label htmlFor="product-supplier" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Supplier (Optional)</label>
                                <select
                                    id="product-supplier"
                                    name="supplier_id"
                                    value={formData.supplier_id}
                                    onChange={handleChange}
                                    disabled={suppliersLoading}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white disabled:opacity-60"
                                >
                                    <option value="">{suppliersLoading ? 'Loading suppliers...' : 'No supplier selected'}</option>
                                    {suppliers.map((supplier) => (
                                        <option key={supplier.supplier_id} value={supplier.supplier_id}>{supplier.name}</option>
                                    ))}
                                </select>
                                {supplierLoadError && <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">{supplierLoadError}</p>}
                            </div>
                            <div>
                                <label htmlFor="product-received-date" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Received Date (Optional)</label>
                                <input
                                    id="product-received-date"
                                    type="date"
                                    name="received_date"
                                    value={formData.received_date}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Sidebar Details */}
                <div className="space-y-6">
                    {/* Media */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                            <ImageIcon className="w-5 h-5 text-blue-500" /> Product Image
                        </h3>

                        <input
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept="image/*"
                            onChange={handleFileChange}
                        />

                        <div
                            className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                            onClick={handleClick}
                        >
                            {formData.image ? (
                                <div className="relative w-full aspect-square rounded-lg overflow-hidden">
                                    <img
                                        src={formData.image}
                                        alt="Preview"
                                        className="w-full h-full object-cover"
                                    />
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setFormData(prev => ({ ...prev, image: '' }));
                                        }}
                                        className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-3">
                                        <Upload className="w-6 h-6" />
                                    </div>
                                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                        Click to upload image
                                    </p>
                                    <p className="text-xs text-slate-500">SVG, PNG, JPG or GIF</p>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Organization */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                            <Layers className="w-5 h-5 text-orange-500" /> Organization
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Status</label>
                                <select
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                >
                                    <option value="active">Active</option>
                                    <option value="draft">Draft</option>
                                    <option value="archived">Archived</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
                                <div className="flex gap-2">
                                    <select
                                        name="category"
                                        value={formData.category}
                                        onChange={handleChange}
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                    >
                                        <option value="">Select Category</option>
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.originalId}>{cat.name}</option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => setShowCategoryModal(true)}
                                        className="px-4 py-2 bg-primary-50 dark:bg-primary-900/10 text-primary-600 hover:bg-primary-100 dark:hover:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl transition-all flex items-center gap-2 text-sm font-bold whitespace-nowrap"
                                    >
                                        <Plus className="w-4 h-4" /> New
                                    </button>
                                </div>
                            </div>

                            {/* <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Tags</label>
                                <input
                                    name="tags"
                                    value={formData.tags}
                                    onChange={handleChange}
                                    placeholder="Separate with commas"
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 dark:text-white"
                                />
                            </div> */}
                        </div>
                    </div>
                </div>
            </div>

            {/* Reusable Category Modal */}
            <CategoryModal
                isOpen={showCategoryModal}
                onClose={() => setShowCategoryModal(false)}
                onCategoryCreated={(cat) => setFormData(prev => ({ ...prev, category: cat.id.toString() }))}
            />
        </div>
    );
}

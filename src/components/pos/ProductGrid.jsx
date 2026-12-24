import React, { useEffect, useState } from 'react';
import { Search, Filter, Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import clsx from 'clsx';
import { useProducts } from '../../context/ProductContext';


const ProductGrid = ({ barcodeInputRef }) => {
    const {
        products,
        categories: CATEGORIES,
        loading,
        error,
    } = useProducts();

    const [activeCategory, setActiveCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const { addToCart } = useCart();

    useEffect(() => {
        if (!loading) {
            barcodeInputRef.current?.focus();
        }
    }, [barcodeInputRef, loading]);

    const filteredProducts = products.filter((product) => {
        const matchesCategory = activeCategory === 'all' || product.category === activeCategory;
        const matchesSearch = 
            (product.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (product.bar_code || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    }).sort((a, b) => {
        const aStock = a.stock || 0;
        const bStock = b.stock || 0;
        
        // Items with stock > 0 come first
        if (aStock > 0 && bStock <= 0) return -1;
        if (aStock <= 0 && bStock > 0) return 1;
        
        // If both are in stock or both are out of stock, maintain original order
        return 0;
    });

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && searchQuery.trim() !== '') {
            // If there's an exact barcode match, prioritize it
            const exactBarcodeMatch = products.find(p =>
                p.bar_code && p.bar_code.toLowerCase() === searchQuery.toLowerCase()
            );

            if (exactBarcodeMatch && exactBarcodeMatch.stock > 0) {
                addToCart(exactBarcodeMatch);
                setSearchQuery('');
                return;
            }

            // Otherwise, if there's exactly one product in the filtered list, and it's in stock, add it
            if (filteredProducts.length === 1 && filteredProducts[0].stock > 0) {
                addToCart(filteredProducts[0]);
                setSearchQuery('');
            }
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-slate-500">Loading products...</div>;
    }

    if (error) {
        return <div className="p-8 text-center text-red-600">{error}</div>;
    }

    return (
        <div className="flex flex-col h-full bg-slate-50/50">
            {/* Filters & Search */}
            <div className="mb-6 space-y-4">
                <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar no-scrollbar">
                    {CATEGORIES.map((cat) => (
                    <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        className={clsx(
                        "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 border",
                        activeCategory === cat.id
                            ? "bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/20"
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                        )}
                    >
                        {/* Category name */}
                        <span>{cat.name}</span>

                        {/* Count badge */}
                        <span
                        className={clsx(
                            "px-2 py-0.5 rounded-full text-xs font-semibold",
                            activeCategory === cat.id
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-500"
                        )}
                        >
                        {cat.count}
                        </span>
                    </button>
                    ))}
                </div>

                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search items or scan barcode..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        ref={barcodeInputRef}
                        className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 shadow-sm transition-all"
                    />
                </div>
            </div>

            {/* Grid */}
            <div className="flex-1 min-h-0 grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 overflow-y-auto pr-2 pb-20 custom-scrollbar">
                {filteredProducts.map((product) => {
                    const isOutOfStock = (product.stock || 0) <= 0;
                    return (
                        <div
                            key={product.id}
                            onClick={() => !isOutOfStock && addToCart(product)}
                            className={clsx(
                                "group bg-white rounded-2xl p-3 border border-slate-100 shadow-sm transition-all duration-200 flex flex-col h-[240px]",
                                isOutOfStock 
                                    ? "opacity-60 cursor-not-allowed grayscale-[0.5]" 
                                    : "hover:shadow-md cursor-pointer hover:-translate-y-1 active:scale-95"
                            )}
                        >
                            <div className="relative h-32 mb-3 rounded-xl overflow-hidden bg-slate-100">
                                <img
                                    src={product.image}
                                    alt={product.name}
                                    className={clsx(
                                        "w-full h-full object-cover transition-transform duration-500",
                                        !isOutOfStock && "group-hover:scale-110"
                                    )}
                                />
                                {isOutOfStock && (
                                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center">
                                        <span className="bg-white/90 px-3 py-1 rounded-full text-[10px] font-bold text-slate-900 uppercase tracking-wider shadow-lg">
                                            Out of Stock
                                        </span>
                                    </div>
                                )}
                                {!isOutOfStock && (
                                    <button className="absolute bottom-2 right-2 w-8 h-8 bg-white/90 backdrop-blur rounded-full flex items-center justify-center shadow-sm text-primary-600 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-y-2 group-hover:translate-y-0">
                                        <Plus className="w-5 h-5" />
                                    </button>
                                )}
                            </div>

                            <div className="flex flex-col flex-1">
                                <h3 className={clsx(
                                    "font-semibold text-sm line-clamp-2 leading-tight mb-1",
                                    isOutOfStock ? "text-slate-400" : "text-slate-800"
                                )}>{product.name}</h3>
                                <p className={clsx(
                                    "text-xs mb-auto font-medium",
                                    isOutOfStock ? "text-red-500" : "text-slate-500"
                                )}>
                                    {isOutOfStock ? 'No Stock' : `${product.stock} in stock`}
                                </p>
                                 <p className="text-[10px] text-slate-400 mb-0.5">Discount RS.{product.discount} </p>
                                 <p className="text-[10px] text-slate-400 mb-0.5">Stoke price RS.{product.stoke_price} </p>

                                <div className="flex items-center justify-between mt-2">
                                    <span className={clsx(
                                        "font-bold text-lg",
                                        isOutOfStock ? "text-slate-400" : "text-primary-600"
                                    )}>RS {product.price.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
                {filteredProducts.length === 0 && (
                    <div className="col-span-full flex flex-col items-center justify-center py-10 text-slate-400">
                        <Filter className="w-12 h-12 mb-3 opacity-20" />
                        <p className="text-sm font-medium">No results found</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductGrid;

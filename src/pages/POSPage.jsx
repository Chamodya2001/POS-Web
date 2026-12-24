import React, { useRef } from 'react';
import ProductGrid from '../components/pos/ProductGrid';
import CartPanel from '../components/pos/CartPanel';

const POSPage = () => {
    const barcodeInputRef = useRef(null);

    return (
        <div className="flex min-h-full flex-col gap-4 pb-4 md:h-full md:min-h-0 md:flex-row">
            {/* Left Side - Products */}
            <div className="h-[65vh] min-w-0 shrink-0 overflow-hidden md:h-full md:flex-1">
                <ProductGrid barcodeInputRef={barcodeInputRef} />
            </div>

            {/* Right Side - Cart */}
            <div className="h-[70vh] w-full shrink-0 md:h-full md:w-[400px] xl:w-[450px]">
                <CartPanel onReceiptClose={() => barcodeInputRef.current?.focus()} />
            </div>
        </div>
    );
};

export default POSPage;

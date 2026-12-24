import { API } from '../services/appService';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
}[character]));

export const generateReceiptHtml = (orderData) => {
    if (!orderData) return '<html><body><h1>Error: No Order Data</h1></body></html>';

    const {
        orderId = 'N/A',
        items = [],
        orderTotal = 0,
        subtotalAmount = orderTotal,
        itemDiscountAmount = 0,
        discountType = 'none',
        discountValue = 0,
        discountAmount = 0,
        previousBalance = 0,
        grandTotal = 0,
        cashPaidAmount = 0,
        cashReceived = cashPaidAmount,
        changeDue = 0,
        remainingBalance = Math.max(grandTotal - cashPaidAmount, 0),
        paymentMethod = 'cash',
        user = null,
        storeProfile = user,
        customer = null,
        date = new Date().toLocaleDateString('en-CA'),
        time = new Date().toLocaleTimeString('en-US', { hour12: true })
    } = orderData;

    const itemCount = items.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0);
    const amountPaid = parseFloat(cashPaidAmount || 0);
    const amountReceived = paymentMethod === 'cash' || paymentMethod === 'partial_cash'
        ? parseFloat(cashReceived || 0)
        : amountPaid;
    const actualChange = parseFloat(changeDue || 0)
        || ((paymentMethod === 'cash' && amountReceived > grandTotal) ? amountReceived - grandTotal : 0);
    const unpaidAmount = parseFloat(remainingBalance)
        || Math.max(parseFloat(grandTotal || 0) - amountPaid, 0);
    const discountLabel = discountType === 'percentage'
        ? `Order discount (${parseFloat(discountValue || 0)}%)`
        : 'Order discount';
    const safeOrderId = escapeHtml(orderId);
    const safeOperatorName = escapeHtml(user?.name || 'Admin');
    const safeDate = escapeHtml(date);
    const safeTime = escapeHtml(time);
    const safeCustomerName = escapeHtml(customer ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim() : 'Walk-in');
    const safeCustomerPhone = customer?.phone_number ? escapeHtml(customer.phone_number) : '';
    const safePaymentMethod = escapeHtml(paymentMethod.replace('_', ' '));
    const shopName = storeProfile?.shop_name || 'NEW FANCY COSMETICS';
    const shopAddress = storeProfile?.address || 'Hospital Road, Aralaganwila';
    const shopPhone = Array.isArray(storeProfile?.phone_number)
        ? storeProfile.phone_number.join(' / ')
        : storeProfile?.phone_number || '071-2400471';
    const safeShopName = escapeHtml(shopName);
    const safeShopAddress = escapeHtml(shopAddress).replace(/\r?\n/g, '<br/>');
    const safeShopPhone = escapeHtml(shopPhone);
    const logoUrl = storeProfile?.image_code
        ? escapeHtml(API.getCandidateImageUrl(storeProfile.image_code))
        : '';
    const logoInitials = escapeHtml(
        shopName.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
    );
    const totalDiscounts = parseFloat(itemDiscountAmount || 0) + parseFloat(discountAmount || 0);

    return `
        <html>
            <head>
                <title>Receipt #${safeOrderId}</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    
                    body { 
                        font-family: Arial, 'Noto Sans Sinhala', sans-serif;
                        width: 58mm;
                        padding: 0;
                        margin: 0;
                        color: #000;
                        background: #fff;
                        line-height: 1.2;
                        font-size: 10px;
                        -webkit-print-color-adjust: exact;
                    }
                    
                    .container {
                        padding: 3mm 5mm;
                    }

                    .text-center { text-align: center; }
                    .text-right { text-align: right !important; }
                    .bold { font-weight: 700; }
                    
                    .receipt-meta { display: flex; justify-content: space-between; font-size: 9px; margin-bottom: 5mm; }
                    .header { margin-bottom: 4px; }
                    .logo {
                        width: 25mm;
                        height: 25mm;
                        margin: 0 auto 2mm;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        font-family: Georgia, serif;
                        font-size: 21px;
                        font-style: italic;
                        font-weight: 700;
                    }
                    .logo-image { width: 100%; height: 100%; object-fit: contain; }
                    .shop-name { font-size: 16px; font-weight: 700; margin-top: 4mm; margin-bottom: 1mm; }
                    .shop-info { font-size: 10px; color: #000; line-height: 1.3; }
                    
                    .divider { 
                        border-top: 1px solid #000; 
                        margin: 5px 0;
                    }
                    
                    .meta-table { 
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 9px;
                        margin-bottom: 4px;
                        font-weight: 600;
                        border-bottom: 1px solid #000;
                    }
                    .meta-table td { padding: 2px 0; vertical-align: top; }
                    
                    .table { width: 100%; border-collapse: collapse; font-size: 10px; table-layout: fixed; }
                    .table th { 
                        text-align: left;
                        padding: 3px 1px; 
                        font-weight: 700;
                        border-bottom: 1px solid #000;
                    }
                    .table td { 
                        padding: 3px 1px; 
                        vertical-align: middle;
                        border-bottom: 1px solid #ddd;
                        overflow: hidden;
                    }
                    .table tr:last-child td { border-bottom: none; }
                    
                    .item-name { font-weight: 600; display: block; line-height: 1.2; width: 100%; white-space: normal; }
                    .item-meta { font-size: 9px; opacity: 0.8; }
                    
                    .summary-table { 
                        width: 100%; 
                        margin-top: 3px; 
                        border-collapse: collapse;
                    }
                    .summary-table td { 
                        padding: 1px 0; 
                        vertical-align: baseline; 
                        line-height: normal;
                    }
                    .summary-table .label { font-weight: 600; }
                    .summary-table .amount { text-align: right; font-weight: 700; }
                    
                    .payable-row {
                        border-top: 1px solid #000;
                        border-bottom: 1px solid #000;
                    }
                    .payable-row td { 
                        padding: 3px 0 !important; 
                        font-size: 12px !important; 
                        font-weight: 700 !important;
                    }

                    .payment-box {
                        margin-top: 2px;
                        padding: 0;
                    }
                    .payment-box table { width: 100%; border-collapse: collapse; }
                    .payment-box td { font-weight: 600; padding: 1px 0; font-size: 9px; vertical-align: baseline; }
                    
                    .footer { 
                        margin-top: 3px; 
                        text-align: center;
                        font-size: 9px;
                        padding-bottom: 1mm;
                    }
                    .discount-total { border-top: 1px solid #000; font-size: 10px; }
                    
                    @media print {
                        @page { size: auto; margin: 0; }
                        body { width: 58mm; height: auto; }
                    }
                </style>
            </head>
            <body>
                <div class="container">
                      <td colspan="2">Sales Receipt #${safeOrderId}</td>
                    <div class="header text-center">
                        <div class="logo">${logoUrl ? `<img class="logo-image" src="${logoUrl}" alt="${safeShopName} logo"/>` : logoInitials}</div>
                        <div class="shop-name">${safeShopName}</div>
                        <div class="shop-info">${safeShopAddress}<br/>${safeShopPhone}</div>
                    </div>

                    <div class="divider"></div>

                    <table class="meta-table">
                        <tr>
                            <td>${safeDate} ${safeTime}</td>
                            <td class="text-right">OP: ${safeOperatorName}</td>
                        </tr>
                        
                        
                        <tr>
                            <td colspan="2">
                                <span class="bold">CUSTOMER:</span> ${safeCustomerName}
                                ${safeCustomerPhone ? `<br/>TEL: ${safeCustomerPhone}` : ''}
                            </td>
                        </tr>
                    </table>

                    <table class="table">
                        <thead>
                            <tr>
                                <th style="width: 39%">Description</th>
                                <th class="text-center" style="width: 13%">Qty</th>
                                <th class="text-right" style="width: 23%">Price</th>
                                <th class="text-right" style="width: 25%">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(item => {
                                const quantity = parseFloat(item.quantity) || 0;
                                const unitPrice = parseFloat(item.price) || 0;
                                const unitDiscount = parseFloat(item.discount) || 0;
                                const lineTotal = Math.max(unitPrice - unitDiscount, 0) * quantity;
                                return `
                                <tr>
                                    <td>
                                        <span class="item-name">${escapeHtml(item.sinhala_name || item.item_name || item.name)}</span>
                                        ${unitDiscount > 0 ? `<span class="item-meta">Discount RS ${unitDiscount.toFixed(2)} /unit</span>` : ''}
                                    </td>
                                    <td class="text-center bold" style="font-size: 13px;">${quantity}</td>
                                    <td class="text-right">${unitPrice.toFixed(2)}</td>
                                    <td class="text-right bold">${lineTotal.toFixed(2)}</td>
                                </tr>
                            `;
                            }).join('')}
                        </tbody>
                    </table>

                    <table class="summary-table">
                        <tr>
                            <td class="label">Items Count:</td>
                            <td class="amount">${itemCount}</td>
                        </tr>
                        <tr>
                            <td class="label">Subtotal:</td>
                            <td class="amount">RS ${parseFloat(subtotalAmount || 0).toFixed(2)}</td>
                        </tr>
                        ${parseFloat(itemDiscountAmount || 0) > 0 ? `
                        <tr>
                            <td class="label">Product discounts:</td>
                            <td class="amount">- RS ${parseFloat(itemDiscountAmount || 0).toFixed(2)}</td>
                        </tr>
                        ` : ''}
                        ${parseFloat(discountAmount || 0) > 0 ? `
                        <tr>
                            <td class="label">${discountLabel}:</td>
                            <td class="amount">- RS ${parseFloat(discountAmount || 0).toFixed(2)}</td>
                        </tr>
                        ` : ''}
                        ${parseFloat(previousBalance || 0) > 0.01 ? `
                        <tr>
                            <td class="label">Previous Balance (not included):</td>
                            <td class="amount">RS ${parseFloat(previousBalance || 0).toFixed(2)}</td>
                        </tr>
                        ` : ''}
                        
                        <tr class="payable-row">
                            <td class="label">RECEIPT TOTAL:</td>
                            <td class="amount">RS ${parseFloat(grandTotal || 0).toFixed(2)}</td>
                        </tr>
                    </table>

                    <div class="payment-box">
                        <table>
                            <tr>
                                <td>PAYMENT METHOD:</td>
                                <td class="text-right uppercase">${safePaymentMethod}</td>
                            </tr>
                            <tr>
                                <td>AMOUNT PAID:</td>
                                <td class="text-right">RS ${amountPaid.toFixed(2)}</td>
                            </tr>
                            ${(paymentMethod === 'cash' || paymentMethod === 'partial_cash') && amountReceived !== amountPaid ? `
                                <tr><td>CASH RECEIVED:</td><td class="text-right">RS ${amountReceived.toFixed(2)}</td></tr>
                            ` : ''}
                            ${actualChange > 0.01 ? `
                            <tr>
                                <td>CHANGE DUE:</td>
                                <td class="text-right">RS ${actualChange.toFixed(2)}</td>
                            </tr>
                            ` : ''}
                        </table>
                    </div>

                    ${unpaidAmount > 0.01 ? `
                        <table class="summary-table">
                            <tr class="bold"><td>BALANCE DUE:</td><td class="amount">RS ${unpaidAmount.toFixed(2)}</td></tr>
                        </table>
                    ` : ''}

                    ${totalDiscounts > 0.01 ? `
                        <table class="summary-table">
                            <tr class="discount-total bold">
                                <td>Total Sales Discounts:</td>
                                <td class="amount">RS ${totalDiscounts.toFixed(2)}</td>
                            </tr>
                        </table>
                    ` : ''}

                    <div class="footer">
                        <div class="bold">*** Thank you, come again! ***</div>
                        <div style="margin-top: 4px; font-size: 8px;">Powered by KCD POS system</div>
                    </div>
                </div>
            </body>
        </html>
    `;
};

export const printReceipt = (orderData) => {
    const html = generateReceiptHtml(orderData);
    
    // Create hidden iframe if it doesn't exist
    let iframe = document.getElementById('print-iframe');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'print-iframe';
        iframe.style.position = 'fixed';
        iframe.style.right = '100vw';
        iframe.style.bottom = '100vh';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        iframe.style.zIndex = '-9999';
        document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    // Trigger printing
    setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
    }, 250);
};

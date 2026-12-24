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

    return `
        <html>
            <head>
                <title>Receipt #${safeOrderId}</title>
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Inconsolata:wght@400;700&family=Noto+Sans+Sinhala:wght@400;700&display=swap');
                    
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    
                    body { 
                        font-family: 'Inconsolata', 'Noto Sans Sinhala', monospace;
                        width: 76mm;
                        padding: 0;
                        margin: 0;
                        color: #000;
                        background: #fff;
                        line-height: 1.1;
                        font-size: 11px;
                        -webkit-print-color-adjust: exact;
                    }
                    
                    .container {
                        padding: 3mm;
                    }

                    .text-center { text-align: center; }
                    .text-right { text-align: right !important; }
                    .bold { font-weight: 700; }
                    
                    .header { margin-bottom: 4px; }
                    .shop-name { font-size: 18px; font-weight: 700; margin-top: 2mm; margin-bottom: 1mm; }
                    .shop-info { font-size: 10px; color: #000; line-height: 1.2; }
                    
                    .divider { 
                        border-top: 2px solid #000; 
                        margin: 3px 0;
                    }
                    
                    .meta-table { 
                        width: 100%;
                        font-size: 10px;
                        margin-bottom: 3px;
                        font-weight: 600;
                    }

                    .customer-info {
                        margin-bottom: 4px;
                        padding: 3px 0; 
                        border-bottom: 1px solid #000;
                        font-size: 11px;
                    }
                    
                    .table { width: 100%; border-collapse: collapse; font-size: 11px; table-layout: fixed; }
                    .table th { 
                        text-align: left;
                        padding: 3px 0; 
                        font-weight: 700;
                        border-bottom: 1.5px solid #000;
                        border-top: 1.5px solid #000;
                        text-transform: uppercase;
                    }
                    .table td { 
                        padding: 2px 0; 
                        vertical-align: middle;
                        border-bottom: 1px dotted #ccc;
                        overflow: hidden;
                    }
                    .table tr:last-child td { border-bottom: none; }
                    
                    .item-name { font-weight: 600; display: block; line-height: 1.2; width: 100%; white-space: normal; }
                    .item-meta { font-size: 9px; opacity: 0.8; }
                    
                    .summary-table { 
                        width: 100%; 
                        margin-top: 7px; 
                        border-top: 1.5px solid #000;
                        border-collapse: collapse;
                    }
                    .summary-table td { 
                        padding: 3px 0; 
                        vertical-align: baseline; 
                        line-height: normal;
                    }
                    .summary-table .label { font-weight: 600; }
                    .summary-table .amount { text-align: right; font-weight: 700; }
                    
                    .payable-row {
                        border-top: 2px solid #000;
                    }
                    .payable-row td { 
                        padding: 6px 0 !important; 
                        font-size: 16px !important; 
                        font-weight: 700 !important;
                    }

                    .payment-box {
                        margin-top: 5px;
                        padding: 4px;
                        border: 1px solid #000;
                    }
                    .payment-box table { width: 100%; border-collapse: collapse; }
                    .payment-box td { font-weight: 600; padding: 2px 0; font-size: 10px; vertical-align: baseline; }
                    
                    .footer { 
                        margin-top: 4px; 
                        text-align: center;
                        font-size: 10px;
                        padding-bottom: 2mm;
                    }
                    
                    @media print {
                        @page { margin: 0; }
                        body { width: 100%; }
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header text-center">
                        <div class="shop-name">NEW FANCY COSMETICS</div>
                        Hospital Road, Aralaganwila<br/>
                        TEL: 071-2400471</div>
                    </div>

                    <div class="divider"></div>

                    <table class="meta-table">
                        <tr>
                            <td>INV: #${safeOrderId}</td>
                            <td class="text-right">OP: ${safeOperatorName}</td>
                        </tr>
                        <tr>
                            <td>DATE: ${safeDate}</td>
                            <td class="text-right">TIME: ${safeTime}</td>
                        </tr>
                    </table>

                    <div class="customer-info">
                        <span class="bold">CUSTOMER:</span> ${safeCustomerName}
                        ${safeCustomerPhone ? `<br/>TEL: ${safeCustomerPhone}` : ''}
                    </div>

                    <table class="table">
                        <thead>
                            <tr>
                                <th style="width: 50%">ITEM</th>
                                <th class="text-center" style="width: 15%">QTY</th>
                                <th class="text-right" style="width: 35%">TOTAL</th>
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
                                        <span class="item-meta">RS ${unitPrice.toFixed(2)} /unit</span>
                                        ${unitDiscount > 0 ? `<span class="item-meta">Discount RS ${unitDiscount.toFixed(2)} /unit</span>` : ''}
                                    </td>
                                    <td class="text-center bold" style="font-size: 13px;">${quantity}</td>
                                    <td class="text-right bold" style="font-size: 12px;">${lineTotal.toFixed(2)}</td>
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
                            <td class="label">TOTAL PAYABLE:</td>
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
                                <td>${paymentMethod === 'cash' || paymentMethod === 'partial_cash' ? 'CASH RECEIVED:' : 'AMOUNT PAID:'}</td>
                                <td class="text-right">RS ${amountReceived.toFixed(2)}</td>
                            </tr>
                            ${amountPaid > 0.01 && amountPaid !== amountReceived ? `
                            <tr>
                                <td>AMOUNT APPLIED:</td>
                                <td class="text-right">RS ${amountPaid.toFixed(2)}</td>
                            </tr>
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
                    <div style="margin-top: 8px; padding: 6px; border: 2px solid #000; text-align: center; border-style: double;">
                        <div style="font-size: 10px; font-weight: 700;">OUTSTANDING AMOUNT</div>
                        <div class="bold" style="font-size: 16px;">RS ${unpaidAmount.toFixed(2)}</div>
                    </div>
                    ` : ''}

                    <div class="footer">
                        <div class="bold">--- THANK YOU! COME AGAIN ---</div>
                        <div style="margin-top: 4px; font-size: 8px; opacity: 0.7;">Powered by BL POS system</div>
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

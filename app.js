// ==========================================================================
// التفاعل الرئيسي وحاسبة الطلبات والمبيعات - مؤسسة سيماب (SIMAP)
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  const data = window.SIMAP_DATA;
  if (!data) return;

  // رابط Formspree API لإرسال الطلبات فوراً إلى بريد الإدارة
  const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xzepwzpe';
  
  // رقم الواتساب المخصص لاستقبال الطلبات من الزبائن
  const WHATSAPP_ORDER_NUMBER = data.company.rawWhatsapp || '213662905226';

  // الحالة العامة للتطبيق
  let selectedProductId = data.products[0].id;
  let selectedWilayaCode = null;
  let selectedDeliveryType = 'home'; // home or desk
  let quantity = 1;

  // عناصر DOM
  const productsContainer = document.getElementById('products-grid-container');
  const productOptionsContainer = document.getElementById('product-options-container');
  const wilayaSelect = document.getElementById('customer-wilaya');
  const addressInput = document.getElementById('customer-address');
  const qtyInput = document.getElementById('customer-quantity');
  const btnQtyMinus = document.getElementById('btn-qty-minus');
  const btnQtyPlus = document.getElementById('btn-qty-plus');

  const summaryTotalPrice = document.getElementById('summary-total-price');

  const checkoutForm = document.getElementById('checkout-form');
  const btnWhatsappDirect = document.getElementById('btn-order-whatsapp-direct');

  const successModal = document.getElementById('success-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnPrintReceipt = document.getElementById('btn-print-receipt');
  const receiptDetails = document.getElementById('receipt-details');

  const adminDrawer = document.getElementById('admin-drawer');
  const btnToggleAdmin = document.getElementById('btn-toggle-admin');
  const btnCloseAdmin = document.getElementById('btn-close-admin');
  const adminOrdersList = document.getElementById('admin-orders-list');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnClearOrders = document.getElementById('btn-clear-orders');

  // 1. عرض منتجات الحقائب في الصفحة
  function renderProducts() {
    productsContainer.innerHTML = data.products.map(prod => `
      <div class="product-card ${prod.id === 'pack-primary' ? 'featured' : ''}">
        <div class="product-card-badge" style="background:${prod.badgeColor}">${prod.badge}</div>
        
        <div class="product-image-container">
          <img src="${prod.image}" alt="${prod.title}">
          ${prod.gift ? `
            <div class="product-gift-tag">
              <i class="fa-solid fa-gift"></i>
              <span>هدية مجانية: <strong>${prod.gift}</strong></span>
            </div>
          ` : ''}
        </div>

        <div class="product-body">
          <div class="product-level-tag"><i class="fa-solid fa-graduation-cap"></i> ${prod.level}</div>
          <h4 class="product-title">${prod.title}</h4>
          
          <div class="product-price-box">
            <span class="price-current">${prod.price} <span class="price-unit">د.ج</span></span>
            <span class="price-old">${prod.oldPrice} د.ج</span>
            <span class="discount-pill">خصم ${prod.discount}%</span>
          </div>

          <div class="contents-preview">
            <div class="contents-title">
              <i class="fa-solid fa-list-check" style="color:var(--primary-main);"></i>
              محتويات الحقيبة المملوءة:
            </div>
            <ul class="contents-list">
              ${prod.contents.slice(0, 5).map(item => `
                <li><i class="fa-solid fa-circle-dot"></i> ${item}</li>
              `).join('')}
              <li style="font-weight:700; color:var(--primary-deep); margin-top:0.2rem;">
                <i class="fa-solid fa-plus-circle"></i> والمزيد من الأدوات المدرسية...
              </li>
            </ul>
          </div>

          <button class="btn-card-order" onclick="selectProductAndScroll('${prod.id}')">
            <i class="fa-solid fa-cart-arrow-down"></i> اطلب هذا العرض الآن
          </button>
        </div>
      </div>
    `).join('');
  }

  // 2. عرض بطاقات التحديد في استمارة الطلب
  function renderProductSelectOptions() {
    productOptionsContainer.innerHTML = data.products.map(prod => `
      <div class="product-select-card ${prod.id === selectedProductId ? 'selected' : ''}" data-id="${prod.id}">
        <input type="radio" name="selected_product" value="${prod.id}" ${prod.id === selectedProductId ? 'checked' : ''}>
        <img src="${prod.image}" class="product-select-thumb" alt="${prod.title}">
        <div class="product-select-info">
          <h4>${prod.title}</h4>
          <p>${prod.price} د.ج ${prod.gift ? `<span style="font-size:0.75rem; color:#DC2626;">(هدية: ${prod.gift})</span>` : ''}</p>
        </div>
      </div>
    `).join('');

    // إضافة مستمعي الأحداث لبطاقات الاختيار
    document.querySelectorAll('.product-select-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedProductId = card.dataset.id;
        document.querySelectorAll('.product-select-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        card.querySelector('input[type="radio"]').checked = true;
        updateOrderSummary();
      });
    });
  }

  // 3. تعبئة قائمة 58 ولاية
  function populateWilayas() {
    wilayaSelect.innerHTML = '<option value="">-- اختر ولايتك من بين 58 ولاية --</option>' +
      data.wilayas.map(w => `<option value="${w.code}">${w.name}</option>`).join('');

    wilayaSelect.addEventListener('change', (e) => {
      selectedWilayaCode = parseInt(e.target.value) || null;
      updateOrderSummary();
    });
  }

  // التحكم بتغيير نوع التوصيل (منزل / مكتب)
  document.querySelectorAll('.delivery-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.delivery-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      const radio = opt.querySelector('input[type="radio"]');
      radio.checked = true;
      selectedDeliveryType = radio.value;
      updateOrderSummary();
    });
  });

  // التحكم بالكميات (+ / -)
  btnQtyMinus.addEventListener('click', () => {
    if (quantity > 1) {
      quantity--;
      qtyInput.value = quantity;
      updateOrderSummary();
    }
  });

  btnQtyPlus.addEventListener('click', () => {
    if (quantity < 50) {
      quantity++;
      qtyInput.value = quantity;
      updateOrderSummary();
    }
  });

  // 5. حاسبة المبلغ الإجمالي
  function calculateTotal() {
    const product = data.products.find(p => p.id === selectedProductId) || data.products[0];
    const total = product.price * quantity;

    return {
      product,
      productSubtotal: total,
      total
    };
  }

  function updateOrderSummary() {
    const calc = calculateTotal();
    if (summaryTotalPrice) summaryTotalPrice.textContent = `${calc.total} د.ج`;

    updateWhatsAppLink(calc);
  }

  // بناء رابط طلب الواتساب
  function updateWhatsAppLink(calc) {
    const name = document.getElementById('customer-name').value.trim() || 'عميل';
    const phone = document.getElementById('customer-phone').value.trim() || 'غير محدد';
    const wilayaObj = data.wilayas.find(w => w.code === selectedWilayaCode);
    const wilayaName = wilayaObj ? wilayaObj.name : 'غير محددة';
    const fullAddress = addressInput ? addressInput.value.trim() : '';

    const text = `سلام عليكم مؤسسة سيماب، أود تقديم طلب شراء:
📦 *العرض:* ${calc.product.title}
🔢 *الكمية:* ${quantity}
👤 *الاسم:* ${name}
📞 *الهاتف:* ${phone}
📍 *الولاية:* ${wilayaName}
🏡 *العنوان والبلدية:* ${fullAddress || 'غير محدد'}
🚚 *نوع التوصيل:* ${selectedDeliveryType === 'home' ? 'توصيل للمنزل' : 'استلام من المكتب'}
💰 *المبلغ الإجمالي عند الاستلام:* ${calc.total} د.ج`;

    btnWhatsappDirect.href = `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent(text)}`;
  }

  // تحديث رابط الواتساب عند كتابة البيانات
  ['customer-name', 'customer-phone', 'customer-address'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => updateOrderSummary());
  });

  // 6. تقديم الاستمارة وتأكيد الطلب وإرساله عبر API Formspree
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!selectedWilayaCode) {
      alert('يرجى اختيار الولاية قبل تأكيد الطلب.');
      wilayaSelect.focus();
      return;
    }

    const submitBtn = checkoutForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn.innerHTML;

    // إظهار مؤشر إرسال API
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري إرسال الطلب عبر السيرفر...';

    const name = document.getElementById('customer-name').value.trim();
    const phone = document.getElementById('customer-phone').value.trim();
    const fullAddress = addressInput ? addressInput.value.trim() : '';

    const calc = calculateTotal();
    const wilayaObj = data.wilayas.find(w => w.code === selectedWilayaCode);

    // إنشاء كائن الطلب الشامل
    const order = {
      id: 'SIMAP-' + Math.floor(100000 + Math.random() * 900000),
      timestamp: new Date().toISOString(),
      dateFormatted: new Date().toLocaleDateString('ar-DZ') + ' ' + new Date().toLocaleTimeString('ar-DZ', {hour: '2-digit', minute:'2-digit'}),
      customerName: name,
      phone: phone,
      wilayaCode: selectedWilayaCode,
      wilayaName: wilayaObj ? wilayaObj.name : '',
      commune: fullAddress,
      fullAddress: fullAddress,
      productId: calc.product.id,
      productTitle: calc.product.title,
      gift: calc.product.gift || "بدون هدية",
      quantity: quantity,
      deliveryType: selectedDeliveryType === 'home' ? 'توصيل للمنزل' : 'توصيل للمكتب',
      totalAmount: calc.total,
      notes: "",
      status: 'جديد'
    };

    // أ) حفظ الطلب محلياً في لوحة التحكم
    saveOrderToStorage(order);

    // ب) إرسال الطلب عبر Formspree API
    try {
      await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          "رقم الطلب": order.id,
          "اسم العميل": order.customerName,
          "رقم الهاتف": order.phone,
          "الولاية": order.wilayaName,
          "البلدية والعنوان": order.fullAddress,
          "العرض المطلوب": order.productTitle,
          "الهدية المرفقة": order.gift,
          "الكمية": order.quantity,
          "نوع التوصيل": order.deliveryType,
          "المبلغ الإجمالي عند الاستلام": order.totalAmount + " د.ج",
          "تاريخ الطلب": order.dateFormatted
        })
      });
      console.log("تم إرسال الطلب إلى API Formspree بنجاح!");
    } catch (err) {
      console.warn("تنبيه: تعذر الاتصال بـ API Formspree، ولكن تم حفظ الطلب محلياً في اللوحة:", err);
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }

    // ج) احتفال بالطلب
    if (window.confetti) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    }

    // د) عرض الإيصال والتأكيد
    renderReceiptModal(order);
    successModal.classList.add('active');

    // إعادة تعيين النموذج
    checkoutForm.reset();
    quantity = 1;
    qtyInput.value = 1;
    selectedWilayaCode = null;
    updateOrderSummary();
  });

  // عرض تفاصيل الفاتورة في النافذة المنبثقة
  function renderReceiptModal(order) {
    receiptDetails.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
        <strong>رقم الطلب المرجعي:</strong>
        <span style="color:var(--primary-deep); font-weight:900;">${order.id}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
        <strong>اسم العميل:</strong>
        <span>${order.customerName} (<span class="phone-number" dir="ltr">${order.phone}</span>)</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
        <strong>الولاية والعنوان:</strong>
        <span>${order.wilayaName} - ${order.fullAddress}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
        <strong>العرض المطلوب:</strong>
        <span>${order.productTitle} (${order.quantity} حقائب)</span>
      </div>
      ${order.gift && order.gift !== "بدون هدية" ? `
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem; color:var(--accent-gold-hover);">
          <strong>الهدية المرفقة مجاناً:</strong>
          <span>🎁 ${order.gift}</span>
        </div>
      ` : ''}
      <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem; color:#1D4ED8; font-weight:700;">
        <strong>مصاريف التوصيل:</strong>
        <span>سنعلمكم بسعر التوصيل عند الاتصال هاتفياً</span>
      </div>
      <div style="display:flex; justify-content:space-between; border-top:1px dashed #CBD5E1; padding-top:0.5rem; margin-top:0.5rem; font-weight:900; font-size:1.15rem;">
        <span>المبلغ الإجمالي عند الاستلام:</span>
        <span style="color:var(--primary-deep);">${order.totalAmount} د.ج</span>
      </div>
    `;
  }

  btnCloseModal.addEventListener('click', () => {
    successModal.classList.remove('active');
  });

  btnPrintReceipt.addEventListener('click', () => {
    window.print();
  });

  // 7. إدارة الطلبات في LocalStorage ولوحة التحكم
  function getOrdersFromStorage() {
    try {
      return JSON.parse(localStorage.getItem('simap_orders')) || [];
    } catch (e) {
      return [];
    }
  }

  function saveOrderToStorage(order) {
    const orders = getOrdersFromStorage();
    orders.unshift(order);
    localStorage.setItem('simap_orders', JSON.stringify(orders));
    updateAdminView();
  }

  function updateAdminView() {
    const orders = getOrdersFromStorage();
    
    // إحصائيات
    document.getElementById('stat-total-orders').textContent = orders.length;
    
    const totalRev = orders.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);
    document.getElementById('stat-total-revenue').textContent = `${totalRev} د.ج`;

    // المنتج الأكثر طلبًا
    if (orders.length > 0) {
      const counts = {};
      orders.forEach(o => counts[o.productTitle] = (counts[o.productTitle] || 0) + 1);
      const top = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
      document.getElementById('stat-top-product').textContent = top;
    } else {
      document.getElementById('stat-top-product').textContent = '-';
    }

    // الجدول
    if (orders.length === 0) {
      adminOrdersList.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:1.5rem;">لا توجد طلبات مسجلة حالياً.</td></tr>`;
      return;
    }

    adminOrdersList.innerHTML = orders.map((o, idx) => `
      <tr>
        <td><strong>${o.id}</strong></td>
        <td>${o.customerName}</td>
        <td><a href="tel:${o.phone}" class="phone-number" dir="ltr">${o.phone}</a></td>
        <td>${o.wilayaName}<br><small style="color:var(--text-muted);">${o.fullAddress || ''}</small></td>
        <td>${o.productTitle} (×${o.quantity})</td>
        <td style="font-weight:800; color:var(--primary-deep);">${o.totalAmount} د.ج</td>
        <td>
          <select onchange="updateOrderStatus('${o.id}', this.value)" style="padding:0.2rem; font-size:0.75rem; border-radius:4px;">
            <option value="جديد" ${o.status === 'جديد' ? 'selected' : ''}>جديد</option>
            <option value="قيد التوصيل" ${o.status === 'قيد التوصيل' ? 'selected' : ''}>قيد التوصيل</option>
            <option value="تم التسليم" ${o.status === 'تم التسليم' ? 'selected' : ''}>تم التسليم</option>
            <option value="ملغى" ${o.status === 'ملغى' ? 'selected' : ''}>ملغى</option>
          </select>
        </td>
        <td style="font-size:0.75rem; color:var(--text-muted);">${o.dateFormatted || ''}</td>
      </tr>
    `).join('');
  }

  window.updateOrderStatus = function(orderId, newStatus) {
    const orders = getOrdersFromStorage();
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].status = newStatus;
      localStorage.setItem('simap_orders', JSON.stringify(orders));
      updateAdminView();
    }
  };

  // فتح وإغلاق لوحة التحكم
  btnToggleAdmin.addEventListener('click', () => {
    updateAdminView();
    adminDrawer.classList.add('open');
  });

  btnCloseAdmin.addEventListener('click', () => {
    adminDrawer.classList.remove('open');
  });

  // تصدير CSV/Excel
  btnExportCsv.addEventListener('click', () => {
    const orders = getOrdersFromStorage();
    if (orders.length === 0) {
      alert('لا توجد طلبات لتصديرها.');
      return;
    }

    let csvContent = "\uFEFFرقم الطلب,العميل,الهاتف,الولاية,العنوان والبلدية,العرض,الكمية,المبلغ الإجمالي عند الاستلام,حالة الطلب,التاريخ\n";
    
    orders.forEach(o => {
      csvContent += `"${o.id}","${o.customerName}","${o.phone}","${o.wilayaName}","${o.fullAddress || ''}","${o.productTitle}","${o.quantity}","${o.totalAmount}","${o.status}","${o.dateFormatted}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `طلبات_مؤسسة_سيماب_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  btnClearOrders.addEventListener('click', () => {
    if (confirm('هل أنت تأكد من مسح جميع الطلبات المسجلة من الجهاز؟')) {
      localStorage.removeItem('simap_orders');
      updateAdminView();
    }
  });

  // 8. عرض الآراء والأسئلة الشائعة
  function renderReviewsAndFaqs() {
    const reviewsContainer = document.getElementById('reviews-container');
    if (reviewsContainer) {
      reviewsContainer.innerHTML = data.testimonials.map(r => `
        <div class="review-card">
          <div class="review-stars">
            ${'<i class="fa-solid fa-star"></i>'.repeat(r.rating)}
          </div>
          <p class="review-text">"${r.comment}"</p>
          <div class="review-author">
            <div class="author-name">${r.name}</div>
            <div class="author-role">${r.role}</div>
          </div>
        </div>
      `).join('');
    }

    const faqContainer = document.getElementById('faq-container');
    if (faqContainer) {
      faqContainer.innerHTML = data.faqs.map(f => `
        <div class="faq-item">
          <div class="faq-question" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'block' ? 'none' : 'block'">
            <span><i class="fa-solid fa-circle-question" style="color:var(--primary-main);"></i> ${f.q}</span>
            <i class="fa-solid fa-chevron-down"></i>
          </div>
          <div class="faq-answer" style="display:none;">
            ${f.a}
          </div>
        </div>
      `).join('');
    }
  }

  // 9. العداد التنازلي للتخفيض
  function startCountdown() {
    let secondsTotal = 12 * 3600 + 45 * 60 + 30;
    const hoursEl = document.getElementById('timer-hours');
    const minEl = document.getElementById('timer-minutes');
    const secEl = document.getElementById('timer-seconds');

    setInterval(() => {
      if (secondsTotal > 0) secondsTotal--;
      const h = Math.floor(secondsTotal / 3600);
      const m = Math.floor((secondsTotal % 3600) / 60);
      const s = secondsTotal % 60;

      if (hoursEl) hoursEl.textContent = String(h).padStart(2, '0');
      if (minEl) minEl.textContent = String(m).padStart(2, '0');
      if (secEl) secEl.textContent = String(s).padStart(2, '0');
    }, 1000);
  }

  // اختيار المنتج والذهاب للاستمارة مباشرة عند النقر
  window.selectProductAndScroll = function(prodId) {
    selectedProductId = prodId;
    renderProductSelectOptions();
    updateOrderSummary();
    const orderSec = document.getElementById('order');
    if (orderSec) orderSec.scrollIntoView({ behavior: 'smooth' });
  };

  // تشغيل التهيئة
  renderProducts();
  renderProductSelectOptions();
  populateWilayas();
  updateOrderSummary();
  renderReviewsAndFaqs();
  startCountdown();
  updateAdminView();
});

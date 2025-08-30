jQuery(document).ready(function($){
    let debounceTimer;

    // Show all on-hold orders on initial page load
    doSearch('on-hold');

    function doSearch(status = '') {
        var search = $('#qkb-order-search-form').find('input[name="search"]').val();
        $('#qkb-order-results').html('<div class="text-center py-4">Loading...</div>');
        $.post(qkbOrderManager.ajax_url, {
            action: 'qkb_order_search',
            nonce: qkbOrderManager.nonce,
            search: search,
            status: status // pass status to PHP
        }, function(res){
            if(res.success){
                var html = '';
                // Show Other Orders first
                if(res.data.others.length){
                    html += '<h2 class="text-xl font-bold mt-4">Other Orders</h2><table class="min-w-full bg-white border border-gray-300"><thead><tr class="bg-gray-200"><th class="py-2 px-4 border">Date</th><th class="py-2 px-4 border">Name</th><th class="py-2 px-4 border">Phone</th><th class="py-2 px-4 border">Address</th><th class="py-2 px-4 border">Status</th><th class="py-2 px-4 border">Action</th></tr></thead><tbody>';
                    res.data.others.forEach(function(order){
                        html += '<tr><td class="py-2 px-4 border">'+order.date+'</td><td class="py-2 px-4 border">'+order.name+'</td><td class="py-2 px-4 border">'+order.phone+'</td><td class="py-2 px-4 border">'+order.address+'</td><td class="py-2 px-4 border">'+order.status+'</td><td class="py-2 px-4 border"><a href="post.php?post='+order.id+'&action=edit" class="bg-blue-500 text-white py-1 px-3 rounded">Edit</a></td></tr>';
                    });
                    html += '</tbody></table>';
                }
                if(res.data.completed.length){
                    html += '<h2 class="text-xl font-bold mt-4">Completed Orders</h2><table class="min-w-full bg-white border border-gray-300"><thead><tr class="bg-gray-200"><th class="py-2 px-4 border">Date</th><th class="py-2 px-4 border">Name</th><th class="py-2 px-4 border">Phone</th><th class="py-2 px-4 border">Address</th><th class="py-2 px-4 border">Action</th></tr></thead><tbody>';
                    res.data.completed.forEach(function(order){
                        html += '<tr><td class="py-2 px-4 border">'+order.date+'</td><td class="py-2 px-4 border">'+order.name+'</td><td class="py-2 px-4 border">'+order.phone+'</td><td class="py-2 px-4 border">'+order.address+'</td><td class="py-2 px-4 border"><a href="post.php?post='+order.id+'&action=edit" class="bg-blue-500 text-white py-1 px-3 rounded">View</a></td></tr>';
                    });
                    html += '</tbody></table>';
                }
                $('#qkb-order-results').html(html);
            }else{
                $('#qkb-order-results').html('<div class="text-center py-4">No orders found.</div>');
            }
        });
    }

    $('#qkb-order-search-form').on('submit', function(e){
        e.preventDefault();
        doSearch();
    });

    $('#qkb-order-search-form input[name="search"]').on('input', function(){
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(doSearch, 400);
    });

    // create order Modal logic
    $('#qkb-create-order-btn').on('click', function(){
        $('#qkb-create-order-modal').removeClass('hidden');
        $('#qkb-create-order-form')[0].reset();
        $('#qkb-create-order-products-table tbody').html('');
        // addProductRow();
        // updateTotal();
        // Make modal bigger
        $('#qkb-create-order-modal .max-w-2xl').removeClass('max-w-2xl').addClass('max-w-4xl');
    });
    $('#qkb-create-order-cancel').on('click', function(){
        $('#qkb-create-order-modal').addClass('hidden');
    });

    //  print ordermodal logic
    // show print order modal
    // Customer search by phone with animation
    $('#qkb-create-order-form input[name="phone"]').on('blur', function(){
        var phone = $(this).val();
        var $name = $('#qkb-create-order-form input[name="name"]');
        var $address = $('#qkb-create-order-form input[name="address"]');
        var $country = 'VN';
        if(phone){
            $name.val('');
            $address.val('');
            // $country.val('VN');
            $name.attr('placeholder', 'Searching...');
            $.post(qkbOrderManager.ajax_url, {
                action: 'qkb_customer_search',
                nonce: qkbOrderManager.nonce,
                phone: phone
            }, function(res){
                $name.attr('placeholder', '');
                if(res.success && res.data){
                    $name.val(res.data.name);
                    $address.val(res.data.address);
                    // $country.val(res.data.country || 'VN');
                }else{
                    $name.val('');
                    $address.val('');
                    // $country.val('VN');
                }
            });
        }
    });

     function updateTotal(){
        var total = 0;
        $('#qkb-create-order-products-table tbody tr').each(function(){
            var subtotal = parseFloat($(this).find('.qkb-product-subtotal').text()) || 0;
            total += subtotal;
        });
        $('#qkb-create-order-total').text(formatNumber(total));
    }

    function formatNumber(num) {
        return Number(num).toLocaleString('vi-VN', { maximumFractionDigits: 0 });
    }

    // Product search autocomplete (simple)
    $(document).on('input', '.qkb-product-search', function(){
        var $input = $(this);
        var query = $input.val();
        if(query.length < 3) return;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function(){
        $.post(qkbOrderManager.ajax_url, {
            action: 'qkb_product_search',
            nonce: qkbOrderManager.nonce,
            query: query
        }, function(res){
            if(res.success && res.data.length){
                var list = $('<ul class="bg-white border absolute z-10"></ul>');
                res.data.forEach(function(prod){
                    list.append(`<li class="cursor-pointer px-2 py-1 hover:bg-gray-200" data-id="${prod.id}" data-name="${prod.name}" data-price="${prod.price}">${prod.name} (${prod.price})</li>`);
                });
                $input.next('.qkb-product-search-list').remove();
                $input.after(list.addClass('qkb-product-search-list'));
            }
        });}, 300); // debounce 300ms
    });

    // Select product from autocomplete
    $(document).on('click', '.qkb-product-search-list li', function(){
        var $li = $(this);
        var $row = $li.closest('tr');
        $row.find('.qkb-product-search').val($li.data('name'));
        $row.find('.qkb-product-id').val($li.data('id'));
        $row.find('.qkb-product-price').text($li.data('price'));
        var qty = parseInt($row.find('.qkb-product-qty').val()) || 1;
        var subtotal = qty * parseFloat($li.data('price'));
        $row.find('.qkb-product-subtotal').text(subtotal.toFixed(0));
        $row.find('.qkb-product-search-list').remove();
        updateTotal();

    });
    

    // Update subtotal on qty change
    $(document).on('input', '.qkb-product-qty', function(){
        var $row = $(this).closest('tr');
        var price = parseFloat($row.find('.qkb-product-price').text()) || 0;
        var qty = parseInt($(this).val()) || 1;
        $row.find('.qkb-product-subtotal').text((price * qty).toFixed(0));
        updateTotal();
    });

    // Remove product row
    $(document).on('click', '.qkb-remove-product-row', function(){
        $(this).closest('tr').remove();
        updateTotal();
    });

    // Save order with duplicate check
    $('#qkb-create-order-form').on('submit', function(e){
        // Error_log(print_r($_post,true));
        // That stray PHP debugging line inside your JS is blowing up before preventDefault() ever runs. As soon as the browser hits:

        e.preventDefault();

        // 1. Read and normalize order_total
        var orderTotalStr = $('#qkb-create-order-total').text().replace(/\./g, '').replace(/,/g, '');
        var orderTotal = parseFloat(orderTotalStr) || 0;
        
        if(orderTotal <= 0){
            alert('Order total must be greater than zero. Check qkb_create_order() on submit callback');
            return;
        }


        var data = $(this).serializeArray();
        data.push({name: 'action', value: 'qkb_create_order'});
        data.push({name: 'nonce', value: qkbOrderManager.nonce});
        data.push({name: 'order_total', value: orderTotal});
        console.log(data);
        $.post(qkbOrderManager.ajax_url, data, function(res){
            if(res.success){
                alert('Order created!');
                $('#qkb-create-order-modal').addClass('hidden');
                doSearch('on-hold');
            }else{
                alert('Error: ' + (res.data || 'Error while saving order. Checks save order()'));
            }
        });
    });

    // Add product to table when button is clicked
    $(document).on('click', '#qkb-add-product-btn', function(){
        // Get values from search bar
        var productId = $('#qkb-product-search-bar').data('id') || '';
        var productName = $('#qkb-product-search-bar').val();
        var qty = parseInt($('#qkb-product-qty-bar').val()) || 1;
        var details = $('#qkb-product-details-bar').val() || 'Khong co ghi chu';
        var price = $('#qkb-product-search-bar').data('price') || 0;

        if (!productName) {
            alert('Please select a product.');
            return;
        }

        // You may want to fetch product price via AJAX or autocomplete selection
        // var price = 0; // Set price from your product search logic
        // For demo, set price to 0

        var idx = $('#qkb-create-order-products-table tbody tr').length + 1;
        var row = `<tr>
            <td class="border px-2">
                <button type="button" class="qkb-remove-product-row bg-red-500 text-white rounded px-2 py-1">X</button>
                <input type="hidden" class="qkb-product-id" name="product_id[]" value="${productId}">
                </td>
            <td class="border px-2">${idx}</td>
            <td class="border px-2">${productName}</td>
            <td class="border px-2"><input type="number" class="qkb-product-qty border rounded p-1 w-16" name="qty[]" value="${qty}" min="1"></td>
            <td class="border px-2"><span class="qkb-product-price">${price}</span></td>
            <td class="border px-2"><span class="qkb-product-subtotal">${(price * qty).toFixed(0)}</span></td>
            <td class="border px-2"><input type="text" class="qkb-product-details border rounded p-1 w-32" name="details[]" value="${details}"></td>
        </tr>`;
        $('#qkb-create-order-products-table tbody').append(row);

        // Optionally clear search bar
        $('#qkb-product-search-bar').val('');
        $('#qkb-product-qty-bar').val(1);
        $('#qkb-product-details-bar').val('');
        

        updateTotal();
    });
    // Autocomplete for the main product search bar
$(document).on('input', '#qkb-product-search-bar', function(){
    var $input = $(this);
    var query = $input.val();
    if(query.length < 3) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function(){
    $.post(qkbOrderManager.ajax_url, {
        action: 'qkb_product_search',
        nonce: qkbOrderManager.nonce,
        query: query
    }, function(res){
        if(res.success && res.data.length){
            var list = $('<ul class="bg-white border absolute z-10"></ul>');
            res.data.forEach(function(prod){
                list.append(`<li class="cursor-pointer px-2 py-1 hover:bg-gray-200" data-id="${prod.id}" data-name="${prod.name}" data-price="${prod.price}">${prod.name} (${prod.price})</li>`);
            });
            $input.next('.qkb-product-search-list').remove();
            $input.after(list.addClass('qkb-product-search-list'));
        }
    });}, 300); // debounce 300ms
});

// Select product from autocomplete for main search bar
$(document).on('click', '#qkb-product-search-bar + .qkb-product-search-list li', function(){
    var $li = $(this);
    var productName = $li.data('name');
    var productId = $li.data('id');
    var price = parseFloat($li.data('price')) || 0;

    // var qty = parseInt($('#qkb-product-qty-bar').val()) || 1;
    // var details = $('#qkb-product-details-bar').val() || 'Khong co ghi chu';
    // 1. Set the selected product name back to the search bar
    // 2. Focus on the quantity input
    // 3. Remove the autocomplete list
    $('#qkb-product-search-bar').val(productName).data({'id': productId, 'price': price});

    $('#qkb-product-qty-bar').focus(); // Ensure qty is set
    
    $('#qkb-product-search-bar + .qkb-product-search-list').remove();
});

// Allow Enter key to add product
$('#qkb-product-search-bar, #qkb-product-qty-bar, #qkb-product-details-bar').on('keydown', function(e){
    if(e.key === 'Enter'){
        e.preventDefault();
        $('#qkb-add-product-btn').click();
        $('#qkb-product-search-bar').focus(); // <-- Focus back to search bar
    }
});
});


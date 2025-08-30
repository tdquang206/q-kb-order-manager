<?php
if ( ! defined( 'ABSPATH' ) ) exit;

// AJAX handler for order search
add_action('wp_ajax_qkb_order_search', function() {
    check_ajax_referer('qkb_order_search', 'nonce');
    $search = isset($_POST['search']) ? sanitize_text_field($_POST['search']) : '';
    $status = isset($_POST['status']) ? sanitize_text_field($_POST['status']) : '';
    $today  = !empty($_POST['today']);

    $args = [
        'limit'        => 50,
        'type'         => 'shop_order',
        'orderby'      => 'date',
        'order'        => 'DESC',
    ];

    if ($status) {
        $args['status'] = [$status];
    } else {
        $args['status'] = ['wc-processing', 'wc-completed', 'wc-on-hold', 'wc-pending'];
    }

    if ($search) {
        $args['search'] = '*' . $search . '*';
    }

    // Filter by today if requested
    if ($today) {
        $args['date_created'] = date('Y-m-d'); // WC uses 'date_created' for filtering
    }

    $orders = wc_get_orders($args);

    $completed = [];
    $others = [];

    foreach ($orders as $order) {
        $name    = $order->get_billing_first_name() . ' ' . $order->get_billing_last_name();
        $phone   = $order->get_billing_phone();
        $address = $order->get_billing_address_1() . ' ' . $order->get_billing_address_2();

        // If not today, filter by phone or name if search is provided
        if (!$today && $search) {
            $haystack = strtolower($name . ' ' . $phone . ' ' . $address);
            if (strpos($haystack, strtolower($search)) === false) {
                continue;
            }
        }

        $order_data = [
            'id'      => $order->get_id(),
            'date'    => $order->get_date_created()->date('Y-m-d H:i'),
            'name'    => esc_html($name),
            'phone'   => esc_html($phone),
            'address' => esc_html($address),
            'status'  => $order->get_status(),
        ];

        if ($order->get_status() === 'completed') {
            $completed[] = $order_data;
        } else {
            $others[] = $order_data;
        }
    }

    wp_send_json_success([
        'completed' => $completed,
        'others'    => $others,
    ]);
});

// Customer search by phone
add_action('wp_ajax_qkb_customer_search', function() {
    check_ajax_referer('qkb_order_search', 'nonce');
    $phone = isset($_POST['phone']) ? sanitize_text_field($_POST['phone']) : '';
    if(!$phone) wp_send_json_error();
    $args = [
        'meta_key' => 'billing_phone',
        'meta_value' => $phone,
        'number' => 1,
        'fields' => 'all'
    ];
    $users = get_users($args);
    if($users){
        $user = $users[0];
        wp_send_json_success([
            'name' => $user->first_name . ' ' . $user->last_name,
            'address' => get_user_meta($user->ID, 'billing_address_1', true),
            'country' => get_user_meta($user->ID, 'billing_country', true)
        ]);
    }else{
        wp_send_json_success(false);
    }
});

// Product search
add_action('wp_ajax_qkb_product_search', function() {
    check_ajax_referer('qkb_order_search', 'nonce');
    $query = isset($_POST['query']) ? sanitize_text_field($_POST['query']) : '';
    $args = [
        'post_type' => 'product',
        'posts_per_page' => 10,
        's' => $query
    ];
    $products = get_posts($args);
    $result = [];
    foreach($products as $prod){
        $price = wc_get_product($prod->ID)->get_price();
        $result[] = [
            'id' => $prod->ID,
            'name' => $prod->post_title,
            'price' => $price
        ];
    }
    wp_send_json_success($result);
});

// Create order
add_action('wp_ajax_qkb_create_order', function() {
    check_ajax_referer('qkb_order_search', 'nonce');
    $phone = sanitize_text_field($_POST['phone']);
    $name = sanitize_text_field($_POST['name']);
    $address = sanitize_text_field($_POST['address']);
    $country = sanitize_text_field($_POST['country']);
    $product_ids = $_POST['product_id'] ?? [];
    $qtys = $_POST['qty'] ?? [];
    $order_total = floatval($_POST['order_total']);

    // Prevent duplicate order: check last 30s
    $args = [
        'limit' => 1,
        'type' => 'shop_order',
        'status' => ['on-hold', 'processing', 'completed', 'pending'],
        'date_created' => '>' . (time() - 90),
        'meta_query' => [
            [
                'key' => 'billing_phone',
                'value' => $phone,
                'compare' => '='
            ],
            [
                'key' => '_order_total',
                'value' => $order_total,
                'compare' => '='
            ],
            ],

    ];
    $duplicate = wc_get_orders($args);
    if(! empty($duplicate)){
        console.log('Duplicate order detected');
        wp_send_json_error('Duplicate order detected. Please wait a moment before creating a new order.');
    }

    // Find or create customer
    $args = [
        'meta_key' => 'billing_phone',
        'meta_value' => $phone,
        'number' => 1,
        'fields' => 'all'
    ];
    $users = get_users($args);
    if($users){
        $user_id = $users[0]->ID;
    }else{
        // Create new user: username = phone, password = phone
        $user_id = wp_insert_user([
            'user_login' => $phone,
            'user_pass' => $phone,
            'first_name' => $name,
            'role' => 'customer'
        ]);
        if(is_wp_error($user_id)){
            error_log('User creation failed: '.$user_id->get_error_message());

            wp_send_json_error('Failed to create user: ' . $user_id->get_error_message());
        }
        update_user_meta($user_id, 'billing_phone', $phone);
        update_user_meta($user_id, 'billing_address_1', $address);
        update_user_meta($user_id, 'billing_country', $country ?: 'VN');
    }

    // Create order
    $order = wc_create_order();
    $order->set_customer_id($user_id);
    $order->set_address([
        'first_name' => $name,
        'address_1' => $address,
        'country' => $country ?: 'VN',
        'phone' => $phone
    ], 'billing');

    foreach($product_ids as $i => $pid){
        $qty = intval($qtys[$i]);
        if($pid && $qty > 0){
            $order->add_product(wc_get_product($pid), $qty);
        }
    }
    $order->set_status('on-hold');
    $order->calculate_totals();
    $order->set_total($order_total); // Override total to match input
    $order->save();

    wp_send_json_success(['order_id' => $order->get_id()]);
});
?>
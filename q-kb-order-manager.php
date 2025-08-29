<?php
/*
Plugin Name: Q KB Order Manager
Description: Manage WooCommerce orders via AJAX: search, group, and edit/view orders.
Version: 1.0.2
Author: Quang
*/

if ( ! defined( 'ABSPATH' ) ) exit;

// Enqueue scripts and styles
add_action('admin_enqueue_scripts', function($hook) {
    if ($hook !== 'toplevel_page_q_kb_order_manager') return;
    wp_enqueue_script('qkb-order-manager', plugin_dir_url(__FILE__).'assets/qkb-order-manager.js', ['jquery'], null, true);
    wp_localize_script('qkb-order-manager', 'qkbOrderManager', [
        'ajax_url' => admin_url('admin-ajax.php'),
        'nonce'    => wp_create_nonce('qkb_order_search')
    ]);
    wp_enqueue_style('qkb-order-manager', plugin_dir_url(__FILE__).'assets/tailwind.min.css');
});

// Add admin menu
add_action('admin_menu', function() {
    add_menu_page(
        'Order Manager',
        'Order Manager',
        'manage_woocommerce',
        'q_kb_order_manager',
        'qkb_order_manager_page',
        'dashicons-list-view',
        56
    );
});

function qkb_order_manager_page() {
    ?>
    <div class="wrap">
        <h1 class="text-2xl font-bold mb-4">Order Manager</h1>
        <form id="qkb-order-search-form" class="mb-4 flex items-center">
            <input type="text" name="search" placeholder="Search by phone, address, name..." class="border rounded p-2 w-1/3">
            <button type="submit" class="bg-blue-500 text-white rounded p-2 ml-2">Search</button>
            <button type="button" id="qkb-create-order-btn" class="bg-green-500 text-white rounded p-2 ml-2">Create Order</button>

        </form>
        <div id="qkb-order-results" class="mt-4"></div>

        <!-- Modal for Create Order -->
        <div id="qkb-create-order-modal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 hidden">
            <div class="bg-white p-6 rounded shadow-lg w-full max-w-6xl">
                <h2 class="text-xl font-bold mb-4">Create Order</h2>
                <form id="qkb-create-order-form">
                    <div class="mb-2">
                        <label class="block font-bold">Phone</label>
                        <input type="text" name="phone" class="border rounded p-2 w-full" required>
                    </div>
                    <div class="mb-2">
                        <label class="block font-bold">Name</label>
                        <input type="text" name="name" class="border rounded p-2 w-full">
                    </div>
                    <div class="mb-2">
                        <label class="block font-bold">Address</label>
                        <input type="text" name="address" class="border rounded p-2 w-full">
                    </div>
                    <!-- <div class="mb-2">
                        <label class="block font-bold">Country</label>
                        <input type="text" name="country" class="border rounded p-2 w-full" value="VN">
                    </div> -->
                    <!-- Modal for Create Product table -->
                    <div class="mb-2">
                        <label class="block font-bold">Products</label>
                        <!-- Product search row OUTSIDE the table -->
                        <div class="flex items-center mb-2">
                            <input type="text" id="qkb-product-search-bar" class="border rounded p-2 w-1/2" placeholder="Search product...">
                            <input type="number" id="qkb-product-qty-bar" class="border rounded p-2 w-20 mx-2" value="1" min="1" placeholder="Số lượng">
                            <input type="text" id="qkb-product-details-bar" class="border rounded p-2 w-1/3 mx-2" placeholder="Ghi chú">
                            <button type="button" id="qkb-add-product-btn" class="bg-blue-500 text-white rounded px-3 py-1">+ Thêm thuốc</button>
                        </div>
                        <!-- Prodcut table here -->
                        <table class="min-w-full bg-white border border-gray-300" id="qkb-create-order-products-table">
                            <thead>
                                <tr class="bg-gray-200">
                                    <th class="py-2 px-4 border">Remove</th>
                                    <th class="py-2 px-4 border">#</th>
                                    <th class="py-2 px-4 border">Product</th>
                                    <th class="py-2 px-4 border">Quantity</th>
                                    <th class="py-2 px-4 border">Price</th>
                                    <th class="py-2 px-4 border">Subtotal</th>
                                    <th class="py-2 px-4 border">Ghi chú</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- Product rows will be added here by JS -->
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="4" class="text-right font-bold border">Total</td>
                                    <td class="border font-bold" id="qkb-create-order-total">0</td>
                                    <td class="border"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <div class="mt-4 flex justify-end">
                        <button type="button" id="qkb-create-order-cancel" class="bg-gray-400 text-white rounded p-2 mr-2">Cancel</button>
                        <button type="submit" class="bg-green-500 text-white rounded p-2">Save Order</button>
                    </div>
                </form>
            </div>
        </div>
        
    </div>
</div>
    </div>
    <?php
}

// Include AJAX handlers
require_once plugin_dir_path(__FILE__) . 'inc/ajax-handlers.php';


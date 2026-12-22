<?php
/**
 * Plugin Name: InkDay Yoast
 * Description: 讓有編輯權限的使用者透過 WordPress REST API 設定草稿的 Yoast SEO 標題與描述。
 * Version: 1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */
defined('ABSPATH') || exit;

add_action('rest_api_init', static function () {
    if (!defined('WPSEO_VERSION')) {
        return;
    }
    register_rest_field('post', 'inkday_yoast', [
        'schema' => [
            'type' => 'object',
            'context' => ['edit'],
            'properties' => [
                'title' => ['type' => 'string', 'maxLength' => 150, 'context' => ['edit']],
                'description' => ['type' => 'string', 'maxLength' => 320, 'context' => ['edit']],
            ],
            'additionalProperties' => false,
        ],
        'get_callback' => static function ($data, $name, $request) {
            $id = (int) ($data['id'] ?? 0);
            if (!$id || $request->get_param('context') !== 'edit' ||
                get_post_status($id) !== 'draft' || !current_user_can('edit_post', $id)) {
                return null;
            }
            return [
                'title' => get_post_meta($id, '_yoast_wpseo_title', true),
                'description' => get_post_meta($id, '_yoast_wpseo_metadesc', true),
            ];
        },
        'update_callback' => static function ($value, $post) {
            $id = $post->ID;
            if (get_post_status($id) !== 'draft' || !current_user_can('edit_post', $id)) {
                return new WP_Error('inkday_denied', '僅可編輯有權限的草稿。', ['status' => 403]);
            }
            if (!isset($value['title'], $value['description']) ||
                !is_string($value['title']) || !is_string($value['description'])) {
                return new WP_Error('inkday_fields', '請提供 SEO 標題和描述。', ['status' => 400]);
            }
            foreach (['title' => '_yoast_wpseo_title', 'description' => '_yoast_wpseo_metadesc'] as $field => $key) {
                update_post_meta($id, $key, wp_slash(sanitize_text_field($value[$field])));
            }
            // The client checks values returned from get_post_meta, including unchanged fields.
            return true;
        },
    ]);
});

// Stop a stale client from switching an already published post back to a draft.
add_filter('rest_pre_insert_post', static function ($prepared, $request) {
    if (!$request->has_param('inkday_yoast')) {
        return $prepared;
    }
    $id = (int) $request->get_param('id');
    if (!$id || get_post_status($id) !== 'draft' || $request->get_param('status') !== 'draft' ||
        !current_user_can('edit_post', $id)) {
        return new WP_Error('inkday_not_draft', '請確認草稿狀態與編輯權限。', ['status' => 409]);
    }
    return $prepared;
}, 10, 2);

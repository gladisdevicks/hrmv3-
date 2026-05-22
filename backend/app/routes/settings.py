from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
import json
import os

settings_bp = Blueprint('settings', __name__)

SETTINGS_FILE = os.path.join(
    os.path.dirname(__file__), '..', '..', 'instance', 'settings.json'
)


def load_settings():
    try:
        with open(SETTINGS_FILE) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def save_settings(data):
    os.makedirs(os.path.dirname(SETTINGS_FILE), exist_ok=True)
    with open(SETTINGS_FILE, 'w') as f:
        json.dump(data, f, indent=2)


@settings_bp.route('', methods=['GET'])
@jwt_required()
def get_settings():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin access only'}), 403
    return jsonify(load_settings()), 200


@settings_bp.route('', methods=['POST'])
@jwt_required()
def update_settings():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin access only'}), 403
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400
    try:
        existing = load_settings()
        existing.update(data)
        save_settings(existing)
    except OSError as e:
        return jsonify({'error': f'Failed to save settings: {str(e)}'}), 500
    return jsonify({'message': 'Settings saved', 'settings': existing}), 200

@settings_bp.route('/public', methods=['GET'])
def get_public_settings():
    s = load_settings()
    return jsonify({'allowed_domain': s.get('allowed_domain', '')}), 200
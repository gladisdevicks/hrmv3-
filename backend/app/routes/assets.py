from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import Asset, Employee

assets_bp = Blueprint('assets', __name__)


def _int(v, d=None):
    try:
        return int(v)
    except (TypeError, ValueError):
        return d


def _emp_uid(jwt_uid):
    e = Employee.objects(user_uid=jwt_uid).first()
    return e.uid if e else None


def _dt(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, '%Y-%m-%d')
    except (ValueError, TypeError):
        return None


@assets_bp.route('', methods=['GET'])
@jwt_required()
def list_assets():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = Asset.objects
    if role == 'employee':
        q = q.filter(assigned_to=_emp_uid(uid))
    else:
        status = request.args.get('status')
        emp_id = request.args.get('employee_id')
        asset_type = request.args.get('asset_type')
        if status:
            q = q.filter(status=status)
        if emp_id:
            q = q.filter(assigned_to=_int(emp_id))
        if asset_type:
            q = q.filter(asset_type=asset_type)
    page = _int(request.args.get('page', 1), 1)
    per_page = _int(request.args.get('per_page', 20), 20)
    all_assets = [a.to_dict() for a in q.order_by('-created_at')]
    total = len(all_assets)
    return jsonify({
        'assets': all_assets[(page - 1) * per_page: page * per_page],
        'total': total,
        'page': page,
        'pages': (total + per_page - 1) // per_page
    }), 200


@assets_bp.route('', methods=['POST'])
@jwt_required()
def create_asset():
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    data = request.get_json()
    if not data or not data.get('name'):
        return jsonify({'error': 'name is required'}), 400
    count = Asset.objects.count()
    a = Asset(
        asset_tag=data.get('asset_tag') or f'AST{(count + 1):04d}',
        name=data['name'],
        asset_type=data.get('asset_type'),
        brand=data.get('brand'),
        model=data.get('model'),
        serial_number=data.get('serial_number'),
        purchase_date=_dt(data.get('purchase_date')),
        purchase_cost=data.get('purchase_cost') or data.get('purchase_price'),
        warranty_expiry=_dt(data.get('warranty_expiry')),
        location=data.get('location'),
        status=data.get('status', 'available'),
        condition=data.get('condition', 'good'),
        notes=data.get('notes')
    )
    a.save()
    return jsonify(a.to_dict()), 201


@assets_bp.route('/<int:aid>', methods=['GET'])
@jwt_required()
def get_asset(aid):
    a = Asset.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Asset not found'}), 404
    return jsonify(a.to_dict()), 200


@assets_bp.route('/<int:aid>', methods=['PUT'])
@jwt_required()
def update_asset(aid):
    a = Asset.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Asset not found'}), 404
    data = request.get_json()
    for f in ('name', 'asset_type', 'brand', 'model', 'serial_number',
              'location', 'status', 'condition', 'notes'):
        if f in data:
            setattr(a, f, data[f])
    a.save()
    return jsonify(a.to_dict()), 200


@assets_bp.route('/<int:aid>', methods=['DELETE'])
@jwt_required()
def delete_asset(aid):
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    a = Asset.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Asset not found'}), 404
    a.delete()
    return jsonify({'message': 'Deleted'}), 200


@assets_bp.route('/<int:aid>/assign', methods=['POST'])
@jwt_required()
def assign_asset(aid):
    claims = get_jwt()
    if claims.get('role') not in ('admin', 'hr'):
        return jsonify({'error': 'Forbidden'}), 403
    a = Asset.objects(uid=aid).first()
    if not a:
        return jsonify({'error': 'Asset not found'}), 404
    data = request.get_json()
    emp_id = _int(data.get('employee_id'))
    # Validate employee exists when assigning
    if emp_id and not Employee.objects(uid=emp_id).first():
        return jsonify({'error': 'Employee not found'}), 404
    a.assigned_to = emp_id
    a.assigned_date = datetime.utcnow() if emp_id else None
    a.status = 'assigned' if emp_id else 'available'
    a.save()
    return jsonify(a.to_dict()), 200


@assets_bp.route('/stats', methods=['GET'])
@jwt_required()
def asset_stats():
    return jsonify({
        'total': Asset.objects.count(),
        'available': Asset.objects(status='available').count(),
        'assigned': Asset.objects(status='assigned').count(),
        'maintenance': Asset.objects(status='maintenance').count(),
    }), 200


@assets_bp.route('/types', methods=['GET'])
@jwt_required()
def asset_types():
    return jsonify([
        'Laptop', 'Desktop', 'Mobile', 'Tablet', 'Monitor',
        'Keyboard', 'Mouse', 'Headset', 'Chair', 'Desk', 'Other'
    ]), 200
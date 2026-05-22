from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime
from app.models import HRMDocument, Employee

documents_bp = Blueprint('documents', __name__)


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


@documents_bp.route('', methods=['GET'])
@jwt_required()
def list_docs():
    claims = get_jwt()
    role = claims.get('role')
    uid = int(get_jwt_identity())
    q = HRMDocument.objects(is_active=True)
    if role == 'employee':
        q = q.filter(employee_id=_emp_uid(uid))
    else:
        emp_id = request.args.get('employee_id')
        if emp_id:
            q = q.filter(employee_id=_int(emp_id))
    cat = request.args.get('category')
    if cat:
        q = q.filter(category=cat)
    docs = [d.to_dict() for d in q.order_by('-uploaded_at')]
    page = _int(request.args.get('page', 1), 1)
    per_page = _int(request.args.get('per_page', 20), 20)
    total = len(docs)
    return jsonify({
        'documents': docs[(page - 1) * per_page: page * per_page],
        'total': total,
        'page': page,
        'pages': (total + per_page - 1) // per_page
    }), 200


@documents_bp.route('/<int:did>', methods=['GET'])
@jwt_required()
def get_doc(did):
    d = HRMDocument.objects(uid=did, is_active=True).first()
    if not d:
        return jsonify({'error': 'Document not found'}), 404
    # Employees can only view their own documents
    claims = get_jwt()
    if claims.get('role') == 'employee':
        uid = int(get_jwt_identity())
        if d.employee_id != _emp_uid(uid):
            return jsonify({'error': 'Forbidden'}), 403
    return jsonify(d.to_dict()), 200


@documents_bp.route('', methods=['POST'])
@jwt_required()
def create_doc():
    data = request.get_json()
    if not data or not data.get('name'):
        return jsonify({'error': 'name is required'}), 400
    uid = int(get_jwt_identity())
    d = HRMDocument(
        employee_id=_int(data.get('employee_id')),
        name=data['name'],
        doc_type=data.get('doc_type'),
        category=data.get('category', 'general'),
        file_url=data.get('file_url'),
        description=data.get('description'),
        is_confidential=bool(data.get('is_confidential', False)),
        expiry_date=_dt(data.get('expiry_date')),
        uploaded_by=uid
    )
    d.save()
    return jsonify(d.to_dict()), 201


@documents_bp.route('/<int:did>', methods=['PUT'])
@jwt_required()
def update_doc(did):
    d = HRMDocument.objects(uid=did, is_active=True).first()
    if not d:
        return jsonify({'error': 'Document not found'}), 404
    data = request.get_json()
    for f in ('name', 'doc_type', 'category', 'description', 'is_confidential', 'is_active'):
        if f in data:
            setattr(d, f, data[f])
    d.save()
    return jsonify(d.to_dict()), 200


@documents_bp.route('/<int:did>', methods=['DELETE'])
@jwt_required()
def delete_doc(did):
    d = HRMDocument.objects(uid=did, is_active=True).first()
    if not d:
        return jsonify({'error': 'Document not found'}), 404
    d.is_active = False
    d.save()
    return jsonify({'message': 'Deleted'}), 200


@documents_bp.route('/categories', methods=['GET'])
@jwt_required()
def doc_categories():
    return jsonify([
        'general', 'contract', 'id_proof', 'payslip',
        'certificate', 'policy', 'other'
    ]), 200


@documents_bp.route('/upload', methods=['POST'])
@jwt_required()
def upload_doc():
    # Placeholder — integrate actual file storage (S3, GCS, etc.) here
    return jsonify({'file_url': '/uploads/placeholder.pdf'}), 200
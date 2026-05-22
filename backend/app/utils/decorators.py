from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request, get_jwt
from app.models import User, AuditLog
from datetime import datetime

def role_required(*roles):
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            identity = get_jwt_identity()
            user = User.objects(uid=int(identity)).first()
            if not user or claims.get('role') not in roles:
                return jsonify({'error': 'Access denied. Insufficient permissions.'}), 403
            return f(*args, **kwargs)
        return decorated
    return decorator

def log_action(action, module):
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            result = f(*args, **kwargs)
            try:
                identity = get_jwt_identity()
                log = AuditLog(
                    user_id=int(identity) if identity else None,
                    action=action,
                    module=module,
                    ip_address=request.remote_addr,
                    user_agent=request.headers.get('User-Agent', '')[:255],
                    timestamp=datetime.utcnow()
                )
                log.save()
            except Exception:
                pass
            return result
        return decorated
    return decorator

def paginate(query, page=1, per_page=20):
    total = query.count()
    items = list(query.skip((page - 1) * per_page).limit(per_page))
    return {
        'items': items,
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    }
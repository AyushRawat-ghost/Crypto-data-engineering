from .predictor import CryptoPredictor

try:
    from .service_wrapper import router
except ImportError:
    router = None

__all__ = ["CryptoPredictor", "router"]

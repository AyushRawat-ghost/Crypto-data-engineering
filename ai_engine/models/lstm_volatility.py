"""
ai_engine/models/lstm_volatility.py
Bidirectional LSTM with Multi-Head Temporal Attention for next-interval volatility forecasting.
"""
import torch
import torch.nn as nn

class TemporalAttention(nn.Module):
    """
    Computes dynamic attention weights over the sequence lookback window,
    allowing the model to focus on recent volatility spikes or trend changes.
    """
    def __init__(self, hidden_dim: int):
        super().__init__()
        self.attention = nn.Sequential(
            nn.Linear(hidden_dim, hidden_dim // 2),
            nn.Tanh(),
            nn.Linear(hidden_dim // 2, 1)
        )

    def forward(self, lstm_output: torch.Tensor) -> torch.Tensor:
        # lstm_output: [batch_size, seq_len, hidden_dim]
        weights = self.attention(lstm_output) # [batch_size, seq_len, 1]
        normalized_weights = torch.softmax(weights, dim=1)
        context_vector = torch.sum(lstm_output * normalized_weights, dim=1) # [batch_size, hidden_dim]
        return context_vector


class BiLSTMAttentionVolatility(nn.Module):
    """
    Deep Bi-LSTM Network with Temporal Attention and Non-Negative Volatility Activation.
    """
    def __init__(
        self,
        input_dim: int,
        hidden_dim: int = 128,
        num_layers: int = 2,
        dropout: float = 0.2
    ):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            bidirectional=True,
            dropout=dropout if num_layers > 1 else 0.0
        )
        self.attention = TemporalAttention(hidden_dim * 2)
        self.head = nn.Sequential(
            nn.Linear(hidden_dim * 2, 64),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(64, 1),
            nn.Softplus() # Guarantees non-negative volatility predictions
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x shape: [batch_size, seq_len, input_dim]
        lstm_out, _ = self.lstm(x)
        context = self.attention(lstm_out)
        out = self.head(context)
        return out.squeeze(-1)

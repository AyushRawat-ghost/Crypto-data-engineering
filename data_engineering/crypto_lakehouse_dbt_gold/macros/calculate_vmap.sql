{% macro calculate_vwap(quote_volume='quote_volume', quantity_col='quantity', precision=8) %}
    ROUND(
        CASE 
            WHEN SUM({{ quantity_col }}) = 0 THEN NULL
            ELSE SUM({{ quote_volume }}) / SUM({{ quantity_col }})
        END,
        {{ precision }}
    )
{% endmacro %}

{% macro calculate_vmap(quote_volume='quote_volume', quantity_col='quantity', precision=8) %}
    {{ calculate_vwap(quote_volume, quantity_col, precision) }}
{% endmacro %}

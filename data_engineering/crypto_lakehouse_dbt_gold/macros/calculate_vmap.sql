{% macro calculate_vmap(quote_volume='quote_volume',quantity_col='quantity',precision=8)%}
    ROUND(
        sum({{quote_volume_col}})/NULLIF(sum({{quantity_col}}),0),
        {{precision}}
    )
{%endmacro%}
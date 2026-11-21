{% macro time_bucket(interval_str, timestamp_col='trade_time') %}
    time_bucket(INTERVAL '{{ interval_str | replace("'", "") }}', {{ timestamp_col }})
{% endmacro %}

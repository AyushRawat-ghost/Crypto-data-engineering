{%macro time_bucket(interval_str,timestamp_col='trade+time')%}
 time_bucket(INTERVAL '{{interval_str}}',{{timestamp_col}})
 {%endmacro%}
package edu.reellab.service;

import java.io.StringReader;
import java.sql.*;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Component;

/** Oracle JDBC helpers keep large text as CLOB and binary media out of list queries. */
@Component
public class SqlStore {
    public final JdbcTemplate jdbc;
    public SqlStore(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public static String camel(String name) {
        String[] words=name.toLowerCase(Locale.ROOT).split("_"); StringBuilder out=new StringBuilder(words[0]);
        for(int i=1;i<words.length;i++) out.append(Character.toUpperCase(words[i].charAt(0))).append(words[i].substring(1));
        return out.toString();
    }
    public List<Map<String,Object>> rows(String sql,Object... args) {
        return jdbc.query(sql, (rs,n) -> {
            Map<String,Object> row=new LinkedHashMap<>(); var meta=rs.getMetaData();
            for(int i=1;i<=meta.getColumnCount();i++) {
                Object value;
                int type=meta.getColumnType(i);
                // Oracle exposes vendor timestamp objects through getObject().
                // Read them through JDBC types before Jackson sees the row.
                if(type==Types.TIMESTAMP_WITH_TIMEZONE || type==-101) {
                    OffsetDateTime time=rs.getObject(i,OffsetDateTime.class);
                    value=time==null?null:time.toString();
                } else if(type==Types.TIMESTAMP || type==Types.DATE || type==-102) {
                    Timestamp time=rs.getTimestamp(i);
                    value=time==null?null:time.toLocalDateTime().toString();
                } else {
                    value=rs.getObject(i);
                }
                if(value instanceof Clob clob) value=clob.getSubString(1,Math.toIntExact(clob.length()));
                if(value instanceof Timestamp timestamp) value=timestamp.toLocalDateTime().toString();
                row.put(camel(meta.getColumnLabel(i)),value);
            } return row;
        },args);
    }
    public Map<String,Object> one(String sql,Object...args) {
        var rows=rows(sql,args); if(rows.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Record not found"); return rows.getFirst();
    }
    public long count(String sql,Object...args) { return jdbc.queryForObject(sql,Long.class,args); }
    public int write(String sql,Object...args) {
        return jdbc.update(connection -> {
            var ps=connection.prepareStatement(sql);
            bind(ps,args); return ps;
        });
    }
    public long insert(String sql,String generatedColumn,Object...args) {
        var keys=new org.springframework.jdbc.support.GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps=connection.prepareStatement(sql,new String[]{generatedColumn});
            bind(ps,args);return ps;
        },keys);
        return java.util.Objects.requireNonNull(keys.getKey(),"Missing generated identity").longValue();
    }
    private static void bind(PreparedStatement ps,Object[] args) throws SQLException {
            for(int i=0;i<args.length;i++) {
                Object value=args[i];
                if(value instanceof LargeText text) ps.setCharacterStream(i+1,new StringReader(text.value()),text.value().length());
                else if(value instanceof byte[] bytes) ps.setBinaryStream(i+1,new java.io.ByteArrayInputStream(bytes),bytes.length);
                else ps.setObject(i+1,value);
            }
    }
    public record LargeText(String value) { }
    public static LargeText clob(String value) { return new LargeText(value==null?"":value.replace("\r\n","\n").replace('\r','\n')); }
}

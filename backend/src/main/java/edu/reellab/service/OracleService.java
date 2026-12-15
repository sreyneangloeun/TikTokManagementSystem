package edu.reellab.service;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.slf4j.*;

@Service
public class OracleService {
    private final JdbcTemplate jdbc;
    private static final Logger log=LoggerFactory.getLogger(OracleService.class);
    private static final Map<String,String> COLUMNS=Map.ofEntries(
        Map.entry("USERS","USER_ID USERNAME EMAIL PASSWORD GOOGLE_SUBJECT BIO PROFILE_IMAGE PROFILE_TYPE ROLE TOKEN_VERSION CREATED_AT UPDATED_AT"),
        Map.entry("VIDEOS","VIDEO_ID USER_ID TITLE CAPTION VIDEO_DATA THUMBNAIL_DATA THUMBNAIL_TYPE CONTENT_TYPE FILE_SIZE DURATION VIEW_COUNT CREATED_AT UPDATED_AT"),
        Map.entry("COMMENTS","COMMENT_ID USER_ID VIDEO_ID PARENT_COMMENT_ID COMMENT_TEXT CREATED_AT UPDATED_AT"),
        Map.entry("VIDEO_LIKES","LIKE_ID USER_ID VIDEO_ID CREATED_AT"),
        Map.entry("FOLLOWS","FOLLOW_ID FOLLOWER_ID FOLLOWING_ID CREATED_AT"),
        Map.entry("HASHTAGS","HASHTAG_ID HASHTAG_NAME CREATED_AT"),
        Map.entry("VIDEO_HASHTAGS","VIDEO_ID HASHTAG_ID"),
        Map.entry("BOOKMARKS","USER_ID VIDEO_ID CREATED_AT"),
        Map.entry("NOTIFICATIONS","NOTIFICATION_ID USER_ID ACTOR_ID MESSAGE VIDEO_ID IS_READ CREATED_AT"));
    private static final List<String> TABLES=COLUMNS.keySet().stream().sorted().toList();
    public OracleService(JdbcTemplate jdbc) {this.jdbc=jdbc;}
    public List<String> missingTables() {
        var actual=jdbc.queryForList("SELECT table_name FROM user_tables",String.class);
        return TABLES.stream().filter(t->!actual.contains(t)).toList();
    }
    public Map<String,Object> health() {
        Map<String,Object> body=new LinkedHashMap<>();body.put("database","Oracle");body.put("requiredTables",TABLES.size());
        try {
            var missing=missingTables();var columns=new ArrayList<String>();
            var definitions=new HashMap<String,String>();
            for(var column:jdbc.queryForList("SELECT table_name,column_name,data_type FROM user_tab_columns")) {
                definitions.put(column.get("TABLE_NAME")+"."+column.get("COLUMN_NAME"),String.valueOf(column.get("DATA_TYPE")));
            }
            COLUMNS.forEach((table,names)-> {
                if(!missing.contains(table)) for(String column:names.split(" ")) {
                    if(!definitions.containsKey(table+"."+column))columns.add(table+"."+column);
                }
            });
            Map<String,String> lobs=Map.of("USERS.PROFILE_IMAGE","BLOB","USERS.BIO","CLOB","VIDEOS.VIDEO_DATA","BLOB","VIDEOS.THUMBNAIL_DATA","BLOB","VIDEOS.CAPTION","CLOB","COMMENTS.COMMENT_TEXT","CLOB");
            for(var entry:lobs.entrySet()) {
                if(!missing.contains(entry.getKey().split("\\.")[0])&&!entry.getValue().equals(definitions.get(entry.getKey())))columns.add(entry.getKey()+" must be "+entry.getValue());
            }
            body.put("status",!missing.isEmpty()?"MISSING_TABLES":!columns.isEmpty()?"MISSING_COLUMNS":"UP");body.put("connected",true);
            body.put("schema",jdbc.queryForObject("SELECT USER FROM dual",String.class));
            body.put("currentSchema",jdbc.queryForObject("SELECT SYS_CONTEXT('USERENV','CURRENT_SCHEMA') FROM dual",String.class));
            body.put("container",jdbc.queryForObject("SELECT SYS_CONTEXT('USERENV','CON_NAME') FROM dual",String.class));
            body.put("connectionTest",jdbc.queryForObject("SELECT 1 FROM dual",Integer.class));
            body.put("existingTables",TABLES.size()-missing.size());body.put("missingTables",missing);body.put("missingColumns",columns);
        } catch(Exception error) {log.error("Oracle health check failed",error);body.put("status","DOWN");body.put("connected",false);body.put("error","Oracle connection unavailable; see backend logs");}
        return body;
    }
}

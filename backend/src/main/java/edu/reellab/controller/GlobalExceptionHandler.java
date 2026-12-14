package edu.reellab.controller;

import java.util.Map;
import org.slf4j.*;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log=LoggerFactory.getLogger(GlobalExceptionHandler.class);
    @ExceptionHandler({org.springframework.web.context.request.async.AsyncRequestNotUsableException.class,org.apache.catalina.connector.ClientAbortException.class})
    void disconnected(Exception error) {log.debug("Client disconnected while a response was streaming");}
    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class) ResponseEntity<?> method(Exception error) {return ResponseEntity.status(405).body(Map.of("message","HTTP method not supported for this endpoint"));}
    @ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class) ResponseEntity<?> mediaType(Exception error) {return ResponseEntity.status(415).body(Map.of("message","Unsupported content type"));}
    @ExceptionHandler(ResponseStatusException.class) ResponseEntity<?> status(ResponseStatusException error) {return ResponseEntity.status(error.getStatusCode()).body(Map.of("message",error.getReason()==null?"Request failed":error.getReason()));}
    @ExceptionHandler(DataIntegrityViolationException.class) ResponseEntity<?> duplicate(DataIntegrityViolationException error) {log.warn("Database constraint rejected request",error);return ResponseEntity.status(409).body(Map.of("message","A username, email or relationship already exists, or this record is still referenced."));}
    @ExceptionHandler({DataAccessException.class,org.springframework.transaction.TransactionException.class}) ResponseEntity<?> database(Exception error) {log.error("Oracle operation failed",error);return ResponseEntity.status(503).body(Map.of("status","DATABASE_ERROR","message","Oracle could not complete the request. Check the backend log for its ORA code."));}
    @ExceptionHandler(MaxUploadSizeExceededException.class) ResponseEntity<?> large(Exception error) {return ResponseEntity.status(413).body(Map.of("message","Upload exceeds the 50 MB video or total request limit."));}
    @ExceptionHandler({IllegalArgumentException.class,org.springframework.http.converter.HttpMessageNotReadableException.class,org.springframework.web.bind.MissingServletRequestParameterException.class,org.springframework.web.multipart.support.MissingServletRequestPartException.class,org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class}) ResponseEntity<?> invalid(Exception error) {return ResponseEntity.badRequest().body(Map.of("message","Invalid request. Check required fields and formats."));}
    @ExceptionHandler(Exception.class) ResponseEntity<?> other(Exception error) {log.error("Request failed",error);return ResponseEntity.internalServerError().body(Map.of("message","Request failed. See the backend log for details."));}
}

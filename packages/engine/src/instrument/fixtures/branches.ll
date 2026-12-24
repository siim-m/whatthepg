; ModuleID = 'branches.c'
source_filename = "branches.c"
target datalayout = "e-m:e-p:32:32-p10:8:8-p20:8:8-i64:64-i128:128-f128:64-n32:64-S128-ni:1:10:20"
target triple = "wasm32-unknown-emscripten"

%struct.Header = type { i16, i16, [4 x i32] }
%union.Token = type { i32 }

$__covrec_C75A9C6D3FEB6215u = comdat any

$__covrec_24C90E62894EBDE0u = comdat any

$__covrec_21A8B38447C752A5u = comdat any

$__covrec_EBB27081C0FEAE53u = comdat any

$__covrec_BCCA2EC2D5D94ADFu = comdat any

$__covrec_4D2957F45EDC634Bu = comdat any

@__profn_judge = private constant [5 x i8] c"judge"
@last_error = hidden global i32 0, align 4, !dbg !0
@__profn_advance = private constant [7 x i8] c"advance"
@__profn_fill = private constant [4 x i8] c"fill"
@__profn_scan = private constant [4 x i8] c"scan"
@__profn_guard = private constant [5 x i8] c"guard"
@__profn_branches.c_double_it = private constant [20 x i8] c"branches.c:double_it"
@__covrec_C75A9C6D3FEB6215u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [214 x i8] }> <{ i64 -4081778119220174315, i32 214, i64 1103564073666427386, i64 -2346833048993268106, [214 x i8] c"\03\01\01\01\12\01\05\02\09\02\09\02\09F\0D\02\09\1E\09#\05\01\11\02\09\02\09F\15\02\09F\15\02\09\05\09\00\09\02\09\17\01\1B\01\0B\02\10\03\01\00\01\01\01\06\00\0F \05\02\00\06\00\0F\05\00\10\01\83\80\80\80\08\0C\01\03\00\07F\00\0A\01\82\80\80\80\08F\01\02\042F\00\06\00\13 \0D\12\00\06\00\13\14\00\0E\00\13\0D\00\14\01\83\80\80\80\08\0D\01\03\00\10\1A\01\12\00\1B \11F\00\12\00\1B\11\00\1D\00 \11\00!\01\83\80\80\80\08\11\01\03\00\10F\01\09\00\17 \156\00\09\00\17\15\00\19\00\9A\80\80\80\08\15\00\1A\00*6\00-\002\04\05\02\14\00D?\00\17\00:\00\00B\00C \00B\00B\00C\01F\01\0F\00\10" }>, section "__llvm_covfun", comdat, align 8
@__covrec_24C90E62894EBDE0u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [93 x i8] }> <{ i64 2650665672057470432, i32 93, i64 262463375444412165, i64 -2346833048993268106, [93 x i8] c"\01\01\03\01\05\01\09\01\0D\0D\01*\01\08\02\01\01\06\00\1A \05\02\00\06\00\1A\05\00\1B\01\83\80\80\80\08\05\01\03\00\16\01\01\06\00\19 \09\06\00\06\00\19\09\00\1A\01\83\80\80\80\08\09\01\03\00\10\01\01\06\00\18 \0D\0A\00\06\00\18\0D\00\19\01\83\80\80\80\08\0D\01\03\00\1E" }>, section "__llvm_covfun", comdat, align 8
@__covrec_21A8B38447C752A5u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [14 x i8] }> <{ i64 2425385780060312229, i32 14, i64 0, i64 -2346833048993268106, [14 x i8] c"\01\01\00\02\01D\01\0B\02\10\02\01\00\01" }>, section "__llvm_covfun", comdat, align 8
@__covrec_EBB27081C0FEAE53u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [14 x i8] }> <{ i64 -1462983226350981549, i32 14, i64 0, i64 -2346833048993268106, [14 x i8] c"\01\01\00\02\01Y\01\06\02\10\02\01\00\01" }>, section "__llvm_covfun", comdat, align 8
@__covrec_BCCA2EC2D5D94ADFu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [51 x i8] }> <{ i64 -4843007034937226529, i32 51, i64 11262329944, i64 -2346833048993268106, [51 x i8] c"\01\01\01\01\05\07\01c\01\04\02\01\01\06\00  \05\02\00\06\00 \05\00!\01\83\80\80\80\08\05\01\03\00\16\02\00\17\01\82\80\80\80\08\02\01\02\00\0A" }>, section "__llvm_covfun", comdat, align 8
@__covrec_4D2957F45EDC634Bu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [9 x i8] }> <{ i64 5560071922040726347, i32 9, i64 24, i64 -2346833048993268106, [9 x i8] c"\01\01\00\01\01\15\01\02\02" }>, section "__llvm_covfun", comdat, align 8
@__llvm_coverage_mapping = private constant { { i32, i32, i32, i32 }, [59 x i8] } { { i32, i32, i32, i32 } { i32 0, i32 59, i32 0, i32 6 }, [59 x i8] c"\028\00,/wyq/packages/engine/src/instrument/fixtures\0Abranches.c" }, section "__llvm_covmap", align 8
@llvm.used = appending global [7 x ptr] [ptr @__covrec_C75A9C6D3FEB6215u, ptr @__covrec_24C90E62894EBDE0u, ptr @__covrec_21A8B38447C752A5u, ptr @__covrec_EBB27081C0FEAE53u, ptr @__covrec_BCCA2EC2D5D94ADFu, ptr @__covrec_4D2957F45EDC634Bu, ptr @__llvm_coverage_mapping], section "llvm.metadata"

; Function Attrs: nounwind
define hidden double @judge(i32 noundef %count, double noundef %cost) #0 !dbg !24 {
entry:
  %retval = alloca double, align 8
  %count.addr = alloca i32, align 4
  %cost.addr = alloca double, align 8
  %amount = alloca i32, align 4
  %total = alloca double, align 8
  %cleanup.dest.slot = alloca i32, align 4
  %i = alloca i32, align 4
  store i32 %count, ptr %count.addr, align 4
    #dbg_declare(ptr %count.addr, !29, !DIExpression(), !36)
  store double %cost, ptr %cost.addr, align 8
    #dbg_declare(ptr %cost.addr, !30, !DIExpression(), !37)
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 0), !dbg !38
  call void @llvm.lifetime.start.p0(ptr %amount), !dbg !39
    #dbg_declare(ptr %amount, !31, !DIExpression(), !40)
  store i32 0, ptr %amount, align 4, !dbg !41
  call void @llvm.lifetime.start.p0(ptr %total), !dbg !42
    #dbg_declare(ptr %total, !33, !DIExpression(), !43)
  store double 0.000000e+00, ptr %total, align 8, !dbg !44
  %0 = load i32, ptr %count.addr, align 4, !dbg !45
  %cmp = icmp slt i32 %0, 0, !dbg !47
  br i1 %cmp, label %if.then, label %if.end, !dbg !48

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 1), !dbg !49
  br label %skipcount, !dbg !50

do.body:                                          ; No predecessors!
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 2), !dbg !49
  br label %skipcount, !dbg !50

skipcount:                                        ; preds = %do.body, %if.then
  store i32 7, ptr @last_error, align 4, !dbg !51
  store double -1.000000e+00, ptr %retval, align 8, !dbg !53
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !53

do.cond:                                          ; No predecessors!
  br label %do.end, !dbg !54

do.end:                                           ; preds = %do.cond
  br label %if.end, !dbg !54

if.end:                                           ; preds = %do.end, %entry
  %1 = load i32, ptr %count.addr, align 4, !dbg !55
  %cmp1 = icmp sgt i32 %1, 5, !dbg !57
  br i1 %cmp1, label %if.then2, label %if.end3, !dbg !58

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 3), !dbg !59
  store i32 1, ptr %amount, align 4, !dbg !60
  br label %if.end3, !dbg !61

if.end3:                                          ; preds = %if.then2, %if.end
  call void @llvm.lifetime.start.p0(ptr %i), !dbg !62
    #dbg_declare(ptr %i, !34, !DIExpression(), !63)
  store i32 0, ptr %i, align 4, !dbg !64
  br label %for.cond, !dbg !62

for.cond:                                         ; preds = %for.inc, %if.end3
  %2 = load i32, ptr %i, align 4, !dbg !65
  %3 = load i32, ptr %count.addr, align 4, !dbg !67
  %cmp4 = icmp slt i32 %2, %3, !dbg !68
  br i1 %cmp4, label %for.body, label %for.cond.cleanup, !dbg !69

for.cond.cleanup:                                 ; preds = %for.cond
  store i32 4, ptr %cleanup.dest.slot, align 4
  call void @llvm.lifetime.end.p0(ptr %i), !dbg !70
  br label %for.end

for.body:                                         ; preds = %for.cond
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 4), !dbg !71
  %4 = load double, ptr %cost.addr, align 8, !dbg !72
  %5 = load double, ptr %total, align 8, !dbg !73
  %add = fadd double %5, %4, !dbg !74
  store double %add, ptr %total, align 8, !dbg !75
  br label %for.inc, !dbg !76

for.inc:                                          ; preds = %for.body
  %6 = load i32, ptr %i, align 4, !dbg !77
  %inc = add nsw i32 %6, 1, !dbg !78
  store i32 %inc, ptr %i, align 4, !dbg !79
  br label %for.cond, !dbg !70, !llvm.loop !80

for.end:                                          ; preds = %for.cond.cleanup
  %7 = load i32, ptr %amount, align 4, !dbg !84
  %cmp5 = icmp eq i32 %7, 1, !dbg !85
  br i1 %cmp5, label %cond.true, label %cond.false, !dbg !86

cond.true:                                        ; preds = %for.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 5), !dbg !38
  %8 = load i32, ptr %count.addr, align 4, !dbg !87
  %call = call i32 @double_it(i32 noundef %8), !dbg !88
  %conv = sitofp i32 %call to double, !dbg !88
  br label %cond.end, !dbg !84

cond.false:                                       ; preds = %for.end
  %9 = load double, ptr %total, align 8, !dbg !89
  br label %cond.end, !dbg !84

cond.end:                                         ; preds = %cond.false, %cond.true
  %cond = phi double [ %conv, %cond.true ], [ %9, %cond.false ], !dbg !90
  store double %cond, ptr %retval, align 8, !dbg !91
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !91

cleanup:                                          ; preds = %cond.end, %skipcount
  call void @llvm.lifetime.end.p0(ptr %total), !dbg !92
  call void @llvm.lifetime.end.p0(ptr %amount), !dbg !92
  %10 = load double, ptr %retval, align 8, !dbg !93
  ret double %10, !dbg !94
}

; Function Attrs: nounwind
declare void @llvm.instrprof.increment(ptr, i64, i32, i32) #1

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.start.p0(ptr captures(none)) #2

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.end.p0(ptr captures(none)) #2

; Function Attrs: nounwind
define internal i32 @double_it(i32 noundef %value) #0 !dbg !95 {
entry:
  %value.addr = alloca i32, align 4
  store i32 %value, ptr %value.addr, align 4
    #dbg_declare(ptr %value.addr, !99, !DIExpression(), !100)
  call void @llvm.instrprof.increment(ptr @__profn_branches.c_double_it, i64 24, i32 1, i32 0), !dbg !101
  %0 = load i32, ptr %value.addr, align 4, !dbg !102
  %mul = mul nsw i32 %0, 2, !dbg !103
  ret i32 %mul, !dbg !104
}

; Function Attrs: nounwind
define hidden i32 @advance(ptr noundef %scan, i32 noundef %last, i32 noundef %direction) #0 !dbg !105 {
entry:
  %scan.addr = alloca ptr, align 4
  %last.addr = alloca i32, align 4
  %direction.addr = alloca i32, align 4
  store ptr %scan, ptr %scan.addr, align 4
    #dbg_declare(ptr %scan.addr, !118, !DIExpression(), !121)
  store i32 %last, ptr %last.addr, align 4
    #dbg_declare(ptr %last.addr, !119, !DIExpression(), !122)
  store i32 %direction, ptr %direction.addr, align 4
    #dbg_declare(ptr %direction.addr, !120, !DIExpression(), !123)
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 0), !dbg !124
  %0 = load ptr, ptr %scan.addr, align 4, !dbg !125
  %position = getelementptr inbounds nuw i8, ptr %0, i32 0, !dbg !127
  %1 = load i32, ptr %position, align 4, !dbg !128
  %inc = add nsw i32 %1, 1, !dbg !129
  store i32 %inc, ptr %position, align 4, !dbg !130
  %cmp = icmp sgt i32 %inc, 3, !dbg !131
  br i1 %cmp, label %if.then, label %if.end, !dbg !132

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 1), !dbg !133
  %2 = load ptr, ptr %scan.addr, align 4, !dbg !134
  %amount = getelementptr inbounds nuw i8, ptr %2, i32 12, !dbg !135
  store i32 1, ptr %amount, align 4, !dbg !136
  br label %if.end, !dbg !134

if.end:                                           ; preds = %if.then, %entry
  %3 = load ptr, ptr %scan.addr, align 4, !dbg !137
  %block = getelementptr inbounds nuw i8, ptr %3, i32 4, !dbg !139
  %4 = load i32, ptr %block, align 4, !dbg !139
  %5 = load i32, ptr %last.addr, align 4, !dbg !140
  %cmp1 = icmp ne i32 %4, %5, !dbg !141
  br i1 %cmp1, label %if.then2, label %if.end5, !dbg !142

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 2), !dbg !143
  %6 = load ptr, ptr %scan.addr, align 4, !dbg !144
  %block3 = getelementptr inbounds nuw i8, ptr %6, i32 4, !dbg !145
  %7 = load i32, ptr %block3, align 4, !dbg !146
  %inc4 = add i32 %7, 1, !dbg !147
  store i32 %inc4, ptr %block3, align 4, !dbg !148
  br label %if.end5, !dbg !144

if.end5:                                          ; preds = %if.then2, %if.end
  %8 = load ptr, ptr %scan.addr, align 4, !dbg !149
  %block6 = getelementptr inbounds nuw i8, ptr %8, i32 4, !dbg !151
  %9 = load i32, ptr %block6, align 4, !dbg !151
  %10 = load i32, ptr %last.addr, align 4, !dbg !152
  %cmp7 = icmp ugt i32 %9, %10, !dbg !153
  br i1 %cmp7, label %if.then8, label %if.end10, !dbg !154

if.then8:                                         ; preds = %if.end5
  call void @llvm.instrprof.increment(ptr @__profn_advance, i64 262463375444412165, i32 4, i32 3), !dbg !155
  %11 = load i32, ptr %direction.addr, align 4, !dbg !156
  %12 = load ptr, ptr %scan.addr, align 4, !dbg !157
  %direction9 = getelementptr inbounds nuw i8, ptr %12, i32 8, !dbg !158
  store i32 %11, ptr %direction9, align 4, !dbg !159
  br label %if.end10, !dbg !157

if.end10:                                         ; preds = %if.then8, %if.end5
  %13 = load ptr, ptr %scan.addr, align 4, !dbg !160
  %block11 = getelementptr inbounds nuw i8, ptr %13, i32 4, !dbg !161
  %14 = load i32, ptr %block11, align 4, !dbg !162
  ret i32 %14, !dbg !163
}

; Function Attrs: nounwind
define hidden void @fill(ptr noundef %page, ptr noundef %hash, i32 noundef %at, ptr noundef %raw) #0 !dbg !164 {
entry:
  %page.addr = alloca ptr, align 4
  %hash.addr = alloca ptr, align 4
  %at.addr = alloca i32, align 4
  %raw.addr = alloca ptr, align 4
  %local = alloca %struct.Header, align 4
  store ptr %page, ptr %page.addr, align 4
    #dbg_declare(ptr %page.addr, !187, !DIExpression(), !192)
  store ptr %hash, ptr %hash.addr, align 4
    #dbg_declare(ptr %hash.addr, !188, !DIExpression(), !193)
  store i32 %at, ptr %at.addr, align 4
    #dbg_declare(ptr %at.addr, !189, !DIExpression(), !194)
  store ptr %raw, ptr %raw.addr, align 4
    #dbg_declare(ptr %raw.addr, !190, !DIExpression(), !195)
  call void @llvm.instrprof.increment(ptr @__profn_fill, i64 0, i32 1, i32 0), !dbg !196
  call void @llvm.lifetime.start.p0(ptr %local), !dbg !197
    #dbg_declare(ptr %local, !191, !DIExpression(), !198)
  %flags2 = getelementptr inbounds nuw i8, ptr %local, i32 2, !dbg !199
  store i16 -25536, ptr %flags2, align 2, !dbg !200
  %flags21 = getelementptr inbounds nuw i8, ptr %local, i32 2, !dbg !201
  %0 = load i16, ptr %flags21, align 2, !dbg !202
  %1 = load ptr, ptr %page.addr, align 4, !dbg !203
  %header = getelementptr inbounds nuw i8, ptr %1, i32 4, !dbg !204
  %flags22 = getelementptr inbounds nuw i8, ptr %header, i32 2, !dbg !205
  store i16 %0, ptr %flags22, align 2, !dbg !206
  %2 = load ptr, ptr %page.addr, align 4, !dbg !207
  %next = getelementptr inbounds nuw i8, ptr %2, i32 24, !dbg !208
  %3 = load ptr, ptr %next, align 4, !dbg !208
  %flags = getelementptr inbounds nuw i8, ptr %3, i32 0, !dbg !209
  store i16 -15536, ptr %flags, align 4, !dbg !210
  %4 = load ptr, ptr %page.addr, align 4, !dbg !211
  %header3 = getelementptr inbounds nuw i8, ptr %4, i32 4, !dbg !212
  %hashes = getelementptr inbounds nuw i8, ptr %header3, i32 4, !dbg !213
  %5 = load i32, ptr %at.addr, align 4, !dbg !214
  %arrayidx = getelementptr inbounds [4 x i8], ptr %hashes, i32 %5, !dbg !211
  store i32 -1294967296, ptr %arrayidx, align 4, !dbg !215
  %6 = load ptr, ptr %hash.addr, align 4, !dbg !216
  store i32 -294967296, ptr %6, align 4, !dbg !217
  %7 = load ptr, ptr %hash.addr, align 4, !dbg !218
  %incdec.ptr = getelementptr inbounds nuw i8, ptr %7, i32 4, !dbg !219
  store ptr %incdec.ptr, ptr %hash.addr, align 4, !dbg !220
  %8 = load ptr, ptr %hash.addr, align 4, !dbg !221
  store i32 1, ptr %8, align 4, !dbg !222
  %9 = load ptr, ptr %raw.addr, align 4, !dbg !223
  %10 = load i32, ptr %at.addr, align 4, !dbg !224
  %arrayidx4 = getelementptr inbounds [4 x i8], ptr %9, i32 %10, !dbg !225
  store i32 5, ptr %arrayidx4, align 4, !dbg !226
  call void @llvm.lifetime.end.p0(ptr %local), !dbg !227
  ret void, !dbg !228
}

; Function Attrs: nounwind
define hidden void @scan(ptr noundef %token, i32 noundef %value) #0 !dbg !229 {
entry:
  %token.addr = alloca ptr, align 4
  %value.addr = alloca i32, align 4
  %local = alloca %union.Token, align 4
  store ptr %token, ptr %token.addr, align 4
    #dbg_declare(ptr %token.addr, !242, !DIExpression(), !245)
  store i32 %value, ptr %value.addr, align 4
    #dbg_declare(ptr %value.addr, !243, !DIExpression(), !246)
  call void @llvm.instrprof.increment(ptr @__profn_scan, i64 0, i32 1, i32 0), !dbg !247
  call void @llvm.lifetime.start.p0(ptr %local), !dbg !248
    #dbg_declare(ptr %local, !244, !DIExpression(), !249)
  %0 = load i32, ptr %value.addr, align 4, !dbg !250
  %1 = load ptr, ptr %token.addr, align 4, !dbg !251
  store i32 %0, ptr %1, align 4, !dbg !252
  %2 = load i32, ptr %value.addr, align 4, !dbg !253
  store i32 %2, ptr %local, align 4, !dbg !254
  %3 = load ptr, ptr %token.addr, align 4, !dbg !255
  call void @llvm.memcpy.p0.p0.i32(ptr align 4 %3, ptr align 4 %local, i32 4, i1 false), !dbg !256
  call void @llvm.lifetime.end.p0(ptr %local), !dbg !257
  ret void, !dbg !258
}

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.memcpy.p0.p0.i32(ptr noalias writeonly captures(none), ptr noalias readonly captures(none), i32, i1 immarg) #2

; Function Attrs: nounwind
define hidden i32 @guard(ptr noundef %place) #0 !dbg !259 {
entry:
  %retval = alloca i32, align 4
  %place.addr = alloca ptr, align 4
  store ptr %place, ptr %place.addr, align 4
    #dbg_declare(ptr %place.addr, !263, !DIExpression(), !264)
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 0), !dbg !265
  %0 = load ptr, ptr %place.addr, align 4, !dbg !266
  %call = call i32 @__sigsetjmp(ptr noundef %0, i32 noundef 0) #4, !dbg !268
  %cmp = icmp eq i32 %call, 0, !dbg !269
  br i1 %cmp, label %if.then, label %if.end, !dbg !270

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_guard, i64 11262329944, i32 2, i32 1), !dbg !271
  %call1 = call i32 @double_it(i32 noundef 1), !dbg !272
  store i32 %call1, ptr %retval, align 4, !dbg !273
  br label %return, !dbg !273

if.end:                                           ; preds = %entry
  store i32 0, ptr %retval, align 4, !dbg !274
  br label %return, !dbg !274

return:                                           ; preds = %if.end, %if.then
  %1 = load i32, ptr %retval, align 4, !dbg !275
  ret i32 %1, !dbg !276
}

; Function Attrs: returns_twice
declare !dbg !277 i32 @__sigsetjmp(ptr noundef, i32 noundef) #3

attributes #0 = { nounwind "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #1 = { nounwind }
attributes #2 = { nocallback nofree nosync nounwind willreturn memory(argmem: readwrite) }
attributes #3 = { returns_twice "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #4 = { returns_twice }

!llvm.dbg.cu = !{!2}
!llvm.module.flags = !{!18, !19, !20, !21, !22}
!llvm.ident = !{!23}

!0 = !DIGlobalVariableExpression(var: !1, expr: !DIExpression())
!1 = distinct !DIGlobalVariable(name: "last_error", scope: !2, file: !3, line: 17, type: !11, isLocal: false, isDefinition: true)
!2 = distinct !DICompileUnit(language: DW_LANG_C11, file: !3, producer: "clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)", isOptimized: true, runtimeVersion: 0, emissionKind: FullDebug, enums: !4, retainedTypes: !15, globals: !17, splitDebugInlining: false, nameTableKind: None)
!3 = !DIFile(filename: "branches.c", directory: "/wyq/packages/engine/src/instrument/fixtures")
!4 = !{!5, !10}
!5 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 4, baseType: !6, size: 32, elements: !7)
!6 = !DIBasicType(name: "unsigned int", size: 32, encoding: DW_ATE_unsigned)
!7 = !{!8, !9}
!8 = !DIEnumerator(name: "FEW", value: 0)
!9 = !DIEnumerator(name: "MANY", value: 1)
!10 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 5, baseType: !11, size: 32, elements: !12)
!11 = !DIBasicType(name: "int", size: 32, encoding: DW_ATE_signed)
!12 = !{!13, !14}
!13 = !DIEnumerator(name: "BACKWARD", value: -1)
!14 = !DIEnumerator(name: "FORWARD", value: 1)
!15 = !{!16}
!16 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !6, size: 32)
!17 = !{!0}
!18 = !{i32 2, !"EnableValueProfiling", i32 0}
!19 = !{i32 7, !"Dwarf Version", i32 4}
!20 = !{i32 2, !"Debug Info Version", i32 3}
!21 = !{i32 1, !"exception-model", !"wasm"}
!22 = !{i32 2, !"debugger-tuning", !"gdb"}
!23 = !{!"clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)"}
!24 = distinct !DISubprogram(name: "judge", scope: !3, file: !3, line: 26, type: !25, scopeLine: 27, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !28, keyInstructions: true)
!25 = !DISubroutineType(types: !26)
!26 = !{!27, !11, !27}
!27 = !DIBasicType(name: "double", size: 64, encoding: DW_ATE_float)
!28 = !{!29, !30, !31, !33, !34}
!29 = !DILocalVariable(name: "count", arg: 1, scope: !24, file: !3, line: 26, type: !11)
!30 = !DILocalVariable(name: "cost", arg: 2, scope: !24, file: !3, line: 26, type: !27)
!31 = !DILocalVariable(name: "amount", scope: !24, file: !3, line: 28, type: !32)
!32 = !DIDerivedType(tag: DW_TAG_typedef, name: "Amount", file: !3, line: 4, baseType: !5)
!33 = !DILocalVariable(name: "total", scope: !24, file: !3, line: 29, type: !27)
!34 = !DILocalVariable(name: "i", scope: !35, file: !3, line: 35, type: !11)
!35 = distinct !DILexicalBlock(scope: !24, file: !3, line: 35, column: 2)
!36 = !DILocation(line: 26, column: 11, scope: !24)
!37 = !DILocation(line: 26, column: 25, scope: !24)
!38 = !DILocation(line: 0, scope: !24)
!39 = !DILocation(line: 28, column: 2, scope: !24)
!40 = !DILocation(line: 28, column: 10, scope: !24)
!41 = !DILocation(line: 28, column: 10, scope: !24, atomGroup: 1, atomRank: 1)
!42 = !DILocation(line: 29, column: 2, scope: !24)
!43 = !DILocation(line: 29, column: 10, scope: !24)
!44 = !DILocation(line: 29, column: 10, scope: !24, atomGroup: 2, atomRank: 1)
!45 = !DILocation(line: 31, column: 6, scope: !46)
!46 = distinct !DILexicalBlock(scope: !24, file: !3, line: 31, column: 6)
!47 = !DILocation(line: 31, column: 12, scope: !46, atomGroup: 3, atomRank: 2)
!48 = !DILocation(line: 31, column: 12, scope: !46, atomGroup: 3, atomRank: 1)
!49 = !DILocation(line: 0, scope: !46)
!50 = !DILocation(line: 32, column: 3, scope: !46)
!51 = !DILocation(line: 32, column: 3, scope: !52, atomGroup: 4, atomRank: 1)
!52 = distinct !DILexicalBlock(scope: !46, file: !3, line: 32, column: 3)
!53 = !DILocation(line: 32, column: 3, scope: !52, atomGroup: 5, atomRank: 1)
!54 = !DILocation(line: 32, column: 3, scope: !52)
!55 = !DILocation(line: 33, column: 6, scope: !56)
!56 = distinct !DILexicalBlock(scope: !24, file: !3, line: 33, column: 6)
!57 = !DILocation(line: 33, column: 12, scope: !56, atomGroup: 6, atomRank: 2)
!58 = !DILocation(line: 33, column: 12, scope: !56, atomGroup: 6, atomRank: 1)
!59 = !DILocation(line: 0, scope: !56)
!60 = !DILocation(line: 34, column: 10, scope: !56, atomGroup: 7, atomRank: 1)
!61 = !DILocation(line: 34, column: 3, scope: !56)
!62 = !DILocation(line: 35, column: 7, scope: !35)
!63 = !DILocation(line: 35, column: 11, scope: !35)
!64 = !DILocation(line: 35, column: 11, scope: !35, atomGroup: 8, atomRank: 1)
!65 = !DILocation(line: 35, column: 18, scope: !66)
!66 = distinct !DILexicalBlock(scope: !35, file: !3, line: 35, column: 2)
!67 = !DILocation(line: 35, column: 22, scope: !66)
!68 = !DILocation(line: 35, column: 20, scope: !66, atomGroup: 9, atomRank: 1)
!69 = !DILocation(line: 35, column: 2, scope: !35, atomGroup: 10, atomRank: 1)
!70 = !DILocation(line: 35, column: 2, scope: !66)
!71 = !DILocation(line: 0, scope: !66)
!72 = !DILocation(line: 36, column: 12, scope: !66)
!73 = !DILocation(line: 36, column: 9, scope: !66)
!74 = !DILocation(line: 36, column: 9, scope: !66, atomGroup: 11, atomRank: 2)
!75 = !DILocation(line: 36, column: 9, scope: !66, atomGroup: 11, atomRank: 1)
!76 = !DILocation(line: 36, column: 3, scope: !66, atomGroup: 13, atomRank: 1)
!77 = !DILocation(line: 35, column: 30, scope: !66)
!78 = !DILocation(line: 35, column: 30, scope: !66, atomGroup: 12, atomRank: 2)
!79 = !DILocation(line: 35, column: 30, scope: !66, atomGroup: 12, atomRank: 1)
!80 = distinct !{!80, !81, !82, !83}
!81 = !DILocation(line: 35, column: 2, scope: !35)
!82 = !DILocation(line: 36, column: 12, scope: !35)
!83 = !{!"llvm.loop.mustprogress"}
!84 = !DILocation(line: 37, column: 9, scope: !24)
!85 = !DILocation(line: 37, column: 16, scope: !24, atomGroup: 15, atomRank: 2)
!86 = !DILocation(line: 37, column: 9, scope: !24, atomGroup: 15, atomRank: 1)
!87 = !DILocation(line: 37, column: 36, scope: !24)
!88 = !DILocation(line: 37, column: 26, scope: !24)
!89 = !DILocation(line: 37, column: 45, scope: !24)
!90 = !DILocation(line: 37, column: 9, scope: !24, atomGroup: 14, atomRank: 2)
!91 = !DILocation(line: 37, column: 2, scope: !24, atomGroup: 14, atomRank: 1)
!92 = !DILocation(line: 38, column: 1, scope: !24)
!93 = !DILocation(line: 38, column: 1, scope: !24, atomGroup: 16, atomRank: 2)
!94 = !DILocation(line: 38, column: 1, scope: !24, atomGroup: 16, atomRank: 1)
!95 = distinct !DISubprogram(name: "double_it", scope: !3, file: !3, line: 20, type: !96, scopeLine: 21, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagLocalToUnit | DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !98, keyInstructions: true)
!96 = !DISubroutineType(types: !97)
!97 = !{!11, !11}
!98 = !{!99}
!99 = !DILocalVariable(name: "value", arg: 1, scope: !95, file: !3, line: 20, type: !11)
!100 = !DILocation(line: 20, column: 15, scope: !95)
!101 = !DILocation(line: 0, scope: !95)
!102 = !DILocation(line: 22, column: 9, scope: !95)
!103 = !DILocation(line: 22, column: 15, scope: !95, atomGroup: 1, atomRank: 2)
!104 = !DILocation(line: 22, column: 2, scope: !95, atomGroup: 1, atomRank: 1)
!105 = distinct !DISubprogram(name: "advance", scope: !3, file: !3, line: 41, type: !106, scopeLine: 42, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !117, keyInstructions: true)
!106 = !DISubroutineType(types: !107)
!107 = !{!6, !108, !6, !115}
!108 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !109, size: 32)
!109 = !DIDerivedType(tag: DW_TAG_typedef, name: "Scan", file: !3, line: 13, baseType: !110)
!110 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Scan", file: !3, line: 7, size: 128, elements: !111)
!111 = !{!112, !113, !114, !116}
!112 = !DIDerivedType(tag: DW_TAG_member, name: "position", scope: !110, file: !3, line: 9, baseType: !11, size: 32)
!113 = !DIDerivedType(tag: DW_TAG_member, name: "block", scope: !110, file: !3, line: 10, baseType: !6, size: 32, offset: 32)
!114 = !DIDerivedType(tag: DW_TAG_member, name: "direction", scope: !110, file: !3, line: 11, baseType: !115, size: 32, offset: 64)
!115 = !DIDerivedType(tag: DW_TAG_typedef, name: "Direction", file: !3, line: 5, baseType: !10)
!116 = !DIDerivedType(tag: DW_TAG_member, name: "amount", scope: !110, file: !3, line: 12, baseType: !32, size: 32, offset: 96)
!117 = !{!118, !119, !120}
!118 = !DILocalVariable(name: "scan", arg: 1, scope: !105, file: !3, line: 41, type: !108)
!119 = !DILocalVariable(name: "last", arg: 2, scope: !105, file: !3, line: 41, type: !6)
!120 = !DILocalVariable(name: "direction", arg: 3, scope: !105, file: !3, line: 41, type: !115)
!121 = !DILocation(line: 41, column: 15, scope: !105)
!122 = !DILocation(line: 41, column: 34, scope: !105)
!123 = !DILocation(line: 41, column: 50, scope: !105)
!124 = !DILocation(line: 0, scope: !105)
!125 = !DILocation(line: 43, column: 8, scope: !126)
!126 = distinct !DILexicalBlock(scope: !105, file: !3, line: 43, column: 6)
!127 = !DILocation(line: 43, column: 14, scope: !126)
!128 = !DILocation(line: 43, column: 6, scope: !126)
!129 = !DILocation(line: 43, column: 6, scope: !126, atomGroup: 1, atomRank: 2)
!130 = !DILocation(line: 43, column: 6, scope: !126, atomGroup: 1, atomRank: 1)
!131 = !DILocation(line: 43, column: 23, scope: !126, atomGroup: 2, atomRank: 2)
!132 = !DILocation(line: 43, column: 23, scope: !126, atomGroup: 2, atomRank: 1)
!133 = !DILocation(line: 0, scope: !126)
!134 = !DILocation(line: 44, column: 3, scope: !126)
!135 = !DILocation(line: 44, column: 9, scope: !126)
!136 = !DILocation(line: 44, column: 16, scope: !126, atomGroup: 3, atomRank: 1)
!137 = !DILocation(line: 45, column: 6, scope: !138)
!138 = distinct !DILexicalBlock(scope: !105, file: !3, line: 45, column: 6)
!139 = !DILocation(line: 45, column: 12, scope: !138)
!140 = !DILocation(line: 45, column: 21, scope: !138)
!141 = !DILocation(line: 45, column: 18, scope: !138, atomGroup: 4, atomRank: 2)
!142 = !DILocation(line: 45, column: 18, scope: !138, atomGroup: 4, atomRank: 1)
!143 = !DILocation(line: 0, scope: !138)
!144 = !DILocation(line: 46, column: 3, scope: !138)
!145 = !DILocation(line: 46, column: 9, scope: !138)
!146 = !DILocation(line: 46, column: 14, scope: !138)
!147 = !DILocation(line: 46, column: 14, scope: !138, atomGroup: 5, atomRank: 2)
!148 = !DILocation(line: 46, column: 14, scope: !138, atomGroup: 5, atomRank: 1)
!149 = !DILocation(line: 47, column: 6, scope: !150)
!150 = distinct !DILexicalBlock(scope: !105, file: !3, line: 47, column: 6)
!151 = !DILocation(line: 47, column: 12, scope: !150)
!152 = !DILocation(line: 47, column: 20, scope: !150)
!153 = !DILocation(line: 47, column: 18, scope: !150, atomGroup: 6, atomRank: 2)
!154 = !DILocation(line: 47, column: 18, scope: !150, atomGroup: 6, atomRank: 1)
!155 = !DILocation(line: 0, scope: !150)
!156 = !DILocation(line: 48, column: 21, scope: !150, atomGroup: 7, atomRank: 2)
!157 = !DILocation(line: 48, column: 3, scope: !150)
!158 = !DILocation(line: 48, column: 9, scope: !150)
!159 = !DILocation(line: 48, column: 19, scope: !150, atomGroup: 7, atomRank: 1)
!160 = !DILocation(line: 49, column: 9, scope: !105)
!161 = !DILocation(line: 49, column: 15, scope: !105)
!162 = !DILocation(line: 49, column: 15, scope: !105, atomGroup: 8, atomRank: 2)
!163 = !DILocation(line: 49, column: 2, scope: !105, atomGroup: 8, atomRank: 1)
!164 = distinct !DISubprogram(name: "fill", scope: !3, file: !3, line: 67, type: !165, scopeLine: 68, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !186, keyInstructions: true)
!165 = !DISubroutineType(types: !166)
!166 = !{null, !167, !16, !11, !185}
!167 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !168, size: 32)
!168 = !DIDerivedType(tag: DW_TAG_typedef, name: "Page", file: !3, line: 64, baseType: !169)
!169 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Page", file: !3, line: 59, size: 224, elements: !170)
!170 = !{!171, !172, !183}
!171 = !DIDerivedType(tag: DW_TAG_member, name: "kind", scope: !169, file: !3, line: 61, baseType: !11, size: 32)
!172 = !DIDerivedType(tag: DW_TAG_member, name: "header", scope: !169, file: !3, line: 62, baseType: !173, size: 160, offset: 32)
!173 = !DIDerivedType(tag: DW_TAG_typedef, name: "Header", file: !3, line: 57, baseType: !174)
!174 = distinct !DICompositeType(tag: DW_TAG_structure_type, name: "Header", file: !3, line: 52, size: 160, elements: !175)
!175 = !{!176, !178, !179}
!176 = !DIDerivedType(tag: DW_TAG_member, name: "flags", scope: !174, file: !3, line: 54, baseType: !177, size: 16)
!177 = !DIBasicType(name: "unsigned short", size: 16, encoding: DW_ATE_unsigned)
!178 = !DIDerivedType(tag: DW_TAG_member, name: "flags2", scope: !174, file: !3, line: 55, baseType: !177, size: 16, offset: 16)
!179 = !DIDerivedType(tag: DW_TAG_member, name: "hashes", scope: !174, file: !3, line: 56, baseType: !180, size: 128, offset: 32)
!180 = !DICompositeType(tag: DW_TAG_array_type, baseType: !6, size: 128, elements: !181)
!181 = !{!182}
!182 = !DISubrange(count: 4)
!183 = !DIDerivedType(tag: DW_TAG_member, name: "next", scope: !169, file: !3, line: 63, baseType: !184, size: 32, offset: 192)
!184 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !173, size: 32)
!185 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: null, size: 32)
!186 = !{!187, !188, !189, !190, !191}
!187 = !DILocalVariable(name: "page", arg: 1, scope: !164, file: !3, line: 67, type: !167)
!188 = !DILocalVariable(name: "hash", arg: 2, scope: !164, file: !3, line: 67, type: !16)
!189 = !DILocalVariable(name: "at", arg: 3, scope: !164, file: !3, line: 67, type: !11)
!190 = !DILocalVariable(name: "raw", arg: 4, scope: !164, file: !3, line: 67, type: !185)
!191 = !DILocalVariable(name: "local", scope: !164, file: !3, line: 69, type: !173)
!192 = !DILocation(line: 67, column: 12, scope: !164)
!193 = !DILocation(line: 67, column: 32, scope: !164)
!194 = !DILocation(line: 67, column: 42, scope: !164)
!195 = !DILocation(line: 67, column: 52, scope: !164)
!196 = !DILocation(line: 0, scope: !164)
!197 = !DILocation(line: 69, column: 2, scope: !164)
!198 = !DILocation(line: 69, column: 10, scope: !164)
!199 = !DILocation(line: 71, column: 8, scope: !164)
!200 = !DILocation(line: 71, column: 15, scope: !164, atomGroup: 1, atomRank: 1)
!201 = !DILocation(line: 72, column: 30, scope: !164)
!202 = !DILocation(line: 72, column: 30, scope: !164, atomGroup: 2, atomRank: 2)
!203 = !DILocation(line: 72, column: 2, scope: !164)
!204 = !DILocation(line: 72, column: 8, scope: !164)
!205 = !DILocation(line: 72, column: 15, scope: !164)
!206 = !DILocation(line: 72, column: 22, scope: !164, atomGroup: 2, atomRank: 1)
!207 = !DILocation(line: 73, column: 2, scope: !164)
!208 = !DILocation(line: 73, column: 8, scope: !164)
!209 = !DILocation(line: 73, column: 14, scope: !164)
!210 = !DILocation(line: 73, column: 20, scope: !164, atomGroup: 3, atomRank: 1)
!211 = !DILocation(line: 74, column: 2, scope: !164)
!212 = !DILocation(line: 74, column: 8, scope: !164)
!213 = !DILocation(line: 74, column: 15, scope: !164)
!214 = !DILocation(line: 74, column: 22, scope: !164)
!215 = !DILocation(line: 74, column: 26, scope: !164, atomGroup: 4, atomRank: 1)
!216 = !DILocation(line: 75, column: 3, scope: !164)
!217 = !DILocation(line: 75, column: 8, scope: !164, atomGroup: 5, atomRank: 1)
!218 = !DILocation(line: 76, column: 6, scope: !164)
!219 = !DILocation(line: 76, column: 6, scope: !164, atomGroup: 6, atomRank: 2)
!220 = !DILocation(line: 76, column: 6, scope: !164, atomGroup: 6, atomRank: 1)
!221 = !DILocation(line: 77, column: 3, scope: !164)
!222 = !DILocation(line: 77, column: 8, scope: !164, atomGroup: 7, atomRank: 1)
!223 = !DILocation(line: 78, column: 20, scope: !164)
!224 = !DILocation(line: 78, column: 25, scope: !164)
!225 = !DILocation(line: 78, column: 2, scope: !164)
!226 = !DILocation(line: 78, column: 29, scope: !164, atomGroup: 8, atomRank: 1)
!227 = !DILocation(line: 79, column: 1, scope: !164)
!228 = !DILocation(line: 79, column: 1, scope: !164, atomGroup: 9, atomRank: 1)
!229 = distinct !DISubprogram(name: "scan", scope: !3, file: !3, line: 88, type: !230, scopeLine: 89, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !241, keyInstructions: true)
!230 = !DISubroutineType(types: !231)
!231 = !{null, !232, !11}
!232 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !233, size: 32)
!233 = !DIDerivedType(tag: DW_TAG_typedef, name: "Token", file: !3, line: 85, baseType: !234)
!234 = distinct !DICompositeType(tag: DW_TAG_union_type, name: "Token", file: !3, line: 81, size: 32, elements: !235)
!235 = !{!236, !237}
!236 = !DIDerivedType(tag: DW_TAG_member, name: "ival", scope: !234, file: !3, line: 83, baseType: !11, size: 32)
!237 = !DIDerivedType(tag: DW_TAG_member, name: "str", scope: !234, file: !3, line: 84, baseType: !238, size: 32)
!238 = !DIDerivedType(tag: DW_TAG_pointer_type, baseType: !239, size: 32)
!239 = !DIDerivedType(tag: DW_TAG_const_type, baseType: !240)
!240 = !DIBasicType(name: "char", size: 8, encoding: DW_ATE_signed_char)
!241 = !{!242, !243, !244}
!242 = !DILocalVariable(name: "token", arg: 1, scope: !229, file: !3, line: 88, type: !232)
!243 = !DILocalVariable(name: "value", arg: 2, scope: !229, file: !3, line: 88, type: !11)
!244 = !DILocalVariable(name: "local", scope: !229, file: !3, line: 90, type: !233)
!245 = !DILocation(line: 88, column: 13, scope: !229)
!246 = !DILocation(line: 88, column: 24, scope: !229)
!247 = !DILocation(line: 0, scope: !229)
!248 = !DILocation(line: 90, column: 2, scope: !229)
!249 = !DILocation(line: 90, column: 9, scope: !229)
!250 = !DILocation(line: 92, column: 16, scope: !229, atomGroup: 1, atomRank: 2)
!251 = !DILocation(line: 92, column: 2, scope: !229)
!252 = !DILocation(line: 92, column: 14, scope: !229, atomGroup: 1, atomRank: 1)
!253 = !DILocation(line: 93, column: 15, scope: !229, atomGroup: 2, atomRank: 2)
!254 = !DILocation(line: 93, column: 13, scope: !229, atomGroup: 2, atomRank: 1)
!255 = !DILocation(line: 94, column: 3, scope: !229)
!256 = !DILocation(line: 94, column: 11, scope: !229, atomGroup: 3, atomRank: 1)
!257 = !DILocation(line: 95, column: 1, scope: !229)
!258 = !DILocation(line: 95, column: 1, scope: !229, atomGroup: 4, atomRank: 1)
!259 = distinct !DISubprogram(name: "guard", scope: !3, file: !3, line: 98, type: !260, scopeLine: 99, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !262, keyInstructions: true)
!260 = !DISubroutineType(types: !261)
!261 = !{!11, !185}
!262 = !{!263}
!263 = !DILocalVariable(name: "place", arg: 1, scope: !259, file: !3, line: 98, type: !185)
!264 = !DILocation(line: 98, column: 13, scope: !259)
!265 = !DILocation(line: 0, scope: !259)
!266 = !DILocation(line: 100, column: 18, scope: !267)
!267 = distinct !DILexicalBlock(scope: !259, file: !3, line: 100, column: 6)
!268 = !DILocation(line: 100, column: 6, scope: !267)
!269 = !DILocation(line: 100, column: 28, scope: !267, atomGroup: 1, atomRank: 2)
!270 = !DILocation(line: 100, column: 28, scope: !267, atomGroup: 1, atomRank: 1)
!271 = !DILocation(line: 0, scope: !267)
!272 = !DILocation(line: 101, column: 10, scope: !267, atomGroup: 2, atomRank: 2)
!273 = !DILocation(line: 101, column: 3, scope: !267, atomGroup: 2, atomRank: 1)
!274 = !DILocation(line: 102, column: 2, scope: !259, atomGroup: 3, atomRank: 1)
!275 = !DILocation(line: 103, column: 1, scope: !259, atomGroup: 4, atomRank: 2)
!276 = !DILocation(line: 103, column: 1, scope: !259, atomGroup: 4, atomRank: 1)
!277 = !DISubprogram(name: "__sigsetjmp", scope: !3, file: !3, line: 15, type: !278, flags: DIFlagPrototyped, spFlags: DISPFlagOptimized)
!278 = !DISubroutineType(types: !279)
!279 = !{!11, !185, !11}
